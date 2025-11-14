/**
 * Conversation Repository Module
 * 
 * Handles storing, retrieving, and managing conversations in the database.
 */

import { processConversations } from '../schemaConverter/index.js';
import { generateUniqueId } from '../utils/idUtils.js';

export class ConversationRepository {
  /**
   * @param {DbConnector} dbConnector - Database connector
   * @param {Object} config - Database configuration
   */
  constructor(dbConnector, config) {
    this.dbConnector = dbConnector;
    this.config = config;
  }
  
  /**
   * Store conversations in the database
   * @param {Array|Object} conversations - Conversations to store
   * @param {Function} progressCallback - Optional callback for progress updates
   * @returns {Promise<Object>} Results of the storage operation
   */
  async storeConversations(conversations, progressCallback = null) {
    // Ensure we have an array
    if (!Array.isArray(conversations)) {
      conversations = [conversations];
    }
    
    if (conversations.length === 0) {
      throw new Error('No conversations to store');
    }
    
    // Convert to unified schema
    const unifiedConversations = processConversations(conversations);
    
    
    // Track stats about new vs. updated conversations
    let stats = {
      newConversations: 0,
      updatedConversations: 0
    };
    
    // Process in batches to avoid memory issues with large datasets
    const BATCH_SIZE = this.config.batchSize;
    const totalConversations = unifiedConversations.length;
    let processed = 0;
    
    // Loop through batches
    for (let i = 0; i < totalConversations; i += BATCH_SIZE) {
      const batch = unifiedConversations.slice(i, i + BATCH_SIZE);
      
      // Process this batch
      const batchStats = await this._storeBatch(batch);
      
      // Update stats
      if (batchStats) {
        stats.newConversations += batchStats.newConversations || 0;
        stats.updatedConversations += batchStats.updatedConversations || 0;
      }
      
      // Update progress
      processed += batch.length;
      
      if (progressCallback) {
        const percent = Math.floor((processed / totalConversations) * 100);
        progressCallback(percent, processed, totalConversations);
      }
    }
    
    return {
      totalStored: processed,
      newConversations: stats.newConversations,
      updatedConversations: stats.updatedConversations
    };
  }
  
  /**
   * Store a batch of conversations
   * @param {Array} batch - Batch of conversations to store
   * @returns {Promise<Object>} Statistics about the operation
   */
  async _storeBatch(batch) {
    return new Promise((resolve, reject) => {
      // Get transaction and store
      const transaction = this.dbConnector.createTransaction(
        this.config.stores.conversations, 
        'readwrite'
      );
      
      const store = transaction.objectStore(this.config.stores.conversations);
      
      // Track statistics for this batch
      let newCount = 0;
      let updateCount = 0;
      
      // Handle transaction completion
      transaction.oncomplete = () => {
        
        resolve({
          newConversations: newCount,
          updatedConversations: updateCount
        });
      };
      
      // Handle transaction errors
      transaction.onerror = (event) => {
        reject(new Error(`Transaction error: ${event.target.error}`));
      };
      
      // Process each conversation in the batch
      batch.forEach(conversation => {
        // Ensure each conversation has a unique ID
        if (!conversation.conversation_id) {
          conversation.conversation_id = generateUniqueId('conv');
        }
        
        // First check if conversation with this ID already exists
        const getRequest = store.index('by_conversation_id').get(conversation.conversation_id);
        
        getRequest.onsuccess = () => {
          const existingConversation = getRequest.result;
          
          if (existingConversation) {
            // Update existing conversation
            
            updateCount++;
            
            // Update while preserving the original database ID
            const updateRequest = store.put({
              ...conversation,
              id: existingConversation.id
            });
            
            updateRequest.onerror = (e) => {
              console.error(`Error updating conversation: ${e.target.error}`);
            };
          } else {
            // Add new conversation
            
            newCount++;
            
            const addRequest = store.add(conversation);
            
            addRequest.onerror = (e) => {
              console.error(`Error adding conversation: ${e.target.error}`);
            };
          }
        };
        
        getRequest.onerror = (e) => {
          console.error(`Error checking for existing conversation: ${e.target.error}`);
        };
      });
    });
  }
  
  /**
   * Get conversations with filtering options
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Conversations matching the query
   */
  async getConversations(options = {}) {
    const defaults = {
      offset: 0,
      limit: 20,
      source: 'all',
      sortOrder: 'newest',
      countOnly: false
    };
    
    const settings = { ...defaults, ...options };
    
    return new Promise((resolve, reject) => {
      try {
        // Get store and index
        const store = this.dbConnector.getObjectStore(this.config.stores.conversations);
        const index = store.index('by_created_at');
        
        // Set direction based on sort order
        const direction = settings.sortOrder === 'newest' ? 'prev' : 'next';
        
        // If countOnly, use a different approach to count all matching items
        if (settings.countOnly) {
          const allResults = [];
          const countCursorRequest = index.openCursor(null, direction);
          
          countCursorRequest.onsuccess = (event) => {
            const cursor = event.target.result;
            
            if (!cursor) {
              // No more results
              return resolve(allResults);
            }
            
            const conversation = cursor.value;
            
            // Apply source filter if not 'all'
            const matchesSource = settings.source === 'all' || 
              this._matchesSource(conversation, settings.source);
            
            // Include in count if it matches filters
            if (matchesSource) {
              // For count, we only need IDs
              allResults.push({
                conversation_id: conversation.conversation_id
              });
            }
            
            // Always continue for count
            cursor.continue();
          };
          
          countCursorRequest.onerror = (event) => {
            reject(new Error(`Error counting conversations: ${event.target.error}`));
          };
          
          return; // Early return for count operation
        }
        
        // Normal retrieval with pagination
        const cursorRequest = index.openCursor(null, direction);
        
        const results = [];
        let skipCount = 0;
        
        cursorRequest.onsuccess = (event) => {
          const cursor = event.target.result;
          
          if (!cursor) {
            // No more results
            return resolve(results);
          }
          
          const conversation = cursor.value;
          
          // Apply source filter if not 'all'
          const matchesSource = settings.source === 'all' || 
            this._matchesSource(conversation, settings.source);
          
          // Include in results if it matches filters
          if (matchesSource) {
            if (skipCount < settings.offset) {
              skipCount++;
            } else if (results.length < settings.limit) {
              // Create a lightweight version for the list view
              results.push(this._createListViewItem(conversation));
            }
          }
          
          // Continue if we need more results
          if (results.length < settings.limit) {
            cursor.continue();
          } else {
            resolve(results);
          }
        };
        
        cursorRequest.onerror = (event) => {
          reject(new Error(`Error retrieving conversations: ${event.target.error}`));
        };
      } catch (error) {
        reject(new Error(`Failed to query conversations: ${error.message}`));
      }
    });
  }
  
  /**
   * Create a lightweight item for list views
   * @param {Object} conversation - Full conversation object
   * @returns {Object} - Lightweight conversation object
   */
  _createListViewItem(conversation) {
    return {
      id: conversation.id,
      conversation_id: conversation.conversation_id,
      title: conversation.title || 'Untitled Conversation',
      created_at: conversation.created_at,
      updated_at: conversation.updated_at,
      source: conversation.source,
      model: conversation.model,
      messageCount: conversation.messages ? conversation.messages.length : 0,
    };
  }
  
  /**
   * Get a conversation by ID
   * @param {string} conversationId - The conversation ID
   * @returns {Promise<Object>} The conversation
   */
  async getConversationById(conversationId) {
    return new Promise((resolve, reject) => {
      // Get store and index
      const store = this.dbConnector.getObjectStore(this.config.stores.conversations);
      const index = store.index('by_conversation_id');
      
      // Get conversation by ID
      const request = index.get(conversationId);
      
      request.onsuccess = () => {
        resolve(request.result);
      };
      
      request.onerror = (event) => {
        reject(new Error(`Error retrieving conversation: ${event.target.error}`));
      };
    });
  }
  
  /**
   * Check if a conversation matches a specific source filter
   * @param {Object} conversation - The conversation to check
   * @param {string} sourceFilter - The source filter
   * @returns {boolean} Whether the conversation matches
   */
  _matchesSource(conversation, sourceFilter) {
    if (sourceFilter === 'all') {
      return true;
    }
    
    const modelName = (conversation.model || '').toLowerCase();
    const source = (conversation.source || '').toLowerCase();
    
    // Special handling for GPT models
    if (sourceFilter === 'gpt') {
      const gptIndicators = ['chatgpt', 'gpt', 'openai'];
      return gptIndicators.some(indicator =>
        source === indicator ||
        source.includes(indicator) ||
        modelName.includes(indicator)
      );
    }
    
    // Special handling for Claude models
    if (sourceFilter === 'claude') {
      const claudeIndicators = ['claude', 'anthropic'];
      return claudeIndicators.some(indicator =>
        source === indicator ||
        source.includes(indicator) ||
        modelName.includes(indicator)
      );
    }
    
    // For any other source, require exact match
    return source === sourceFilter;
  }
  
  /**
   * Clear all data from the database
   * @returns {Promise<void>}
   */
  async clearDatabase() {
    return new Promise((resolve, reject) => {
      // Get store
      const store = this.dbConnector.getObjectStore(
        this.config.stores.conversations, 
        'readwrite'
      );
      
      // Clear the store
      const request = store.clear();
      
      request.onsuccess = () => {
        
        resolve();
      };
      
      request.onerror = (event) => {
        reject(new Error(`Error clearing database: ${event.target.error}`));
      };
    });
  }
  
  /**
   * Check if there are any conversations in the database
   * @returns {Promise<boolean>} Whether there are conversations
   */
  async hasConversations() {
    return new Promise((resolve, reject) => {
      // Get store
      const store = this.dbConnector.getObjectStore(this.config.stores.conversations);
      
      // Count items
      const countRequest = store.count();
      
      countRequest.onsuccess = () => {
        resolve(countRequest.result > 0);
      };
      
      countRequest.onerror = (event) => {
        reject(new Error(`Error counting conversations: ${event.target.error}`));
      };
    });
  }
}
