/**
 * Database Manager Module
 * 
 * Orchestrates database operations and coordinates specialized components.
 */

import { DB_CONFIG } from './dbConfig.js';
import { DbConnector } from './dbConnector.js';
import { ConversationRepository } from './conversationRepository.js';

/**
 * Main class for coordinating database operations
 */
export class DatabaseManager {
  constructor() {
    // Create dependencies
    this.dbConnector = new DbConnector(DB_CONFIG);
    this.conversationRepo = new ConversationRepository(this.dbConnector, DB_CONFIG);
    
    // Track initialization state
    this.isInitialized = false;
  }
  
  /**
   * Initialize the database connection
   * @returns {Promise<IDBDatabase>} The database connection
   */
  async init() {
    if (this.isInitialized) {
      return this.dbConnector.getConnection();
    }
    
    try {
      // Initialize database connection
      await this.dbConnector.connect();
      
      // Set initialized flag
      this.isInitialized = true;
      
      // Return the database connection
      return this.dbConnector.getConnection();
    } catch (error) {
      console.error('Failed to initialize database:', error);
      throw error;
    }
  }
  
  /**
   * Store conversations in the database
   * @param {Array|Object} conversations - Conversations to store
   * @param {Function} progressCallback - Optional callback for progress updates
   * @returns {Promise<Object>} Results of the storage operation
   */
  async storeConversations(conversations, progressCallback) {
    // Ensure database is initialized
    if (!this.isInitialized) {
      await this.init();
    }
    
    // Store conversations
    return this.conversationRepo.storeConversations(conversations, progressCallback);
  }
  
  /**
   * Get conversations with filtering options
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Conversations matching the query
   */
  async getConversations(options) {
    // Ensure database is initialized
    if (!this.isInitialized) {
      await this.init();
    }
    
    // Use conversation repository for queries
    return this.conversationRepo.getConversations(options);
  }
  
  /**
   * Get a conversation by ID
   * @param {string} conversationId - The conversation ID
   * @returns {Promise<Object>} The conversation
   */
  async getConversationById(conversationId) {
    // Ensure database is initialized
    if (!this.isInitialized) {
      await this.init();
    }
    
    // Get conversation by ID
    return this.conversationRepo.getConversationById(conversationId);
  }
  
  /**
   * Clear all data from the database
   * @returns {Promise<void>}
   */
  async clearDatabase() {
    // Ensure database is initialized
    if (!this.isInitialized) {
      await this.init();
    }
    
    // Clear the database
    return this.conversationRepo.clearDatabase();
  }
  
  /**
   * Check if there are any conversations in the database
   * @returns {Promise<boolean>} Whether there are conversations
   */
  async hasConversations() {
    // Ensure database is initialized
    if (!this.isInitialized) {
      await this.init();
    }
    
    // Check if there are any conversations
    return this.conversationRepo.hasConversations();
  }
}
