/**
 * Database Module Entry Point
 * 
 * This module exports the database API needed by the application.
 * It handles initialization and provides access to database operations.
 */

import { DatabaseManager } from './databaseManager.js';

// Create singleton instance
const dbManager = new DatabaseManager();

/**
 * Initialize the database connection
 * @returns {Promise<IDBDatabase>} The database connection
 */
export async function initDb() {
  return dbManager.init();
}

/**
 * Store conversations in the database
 * @param {Array|Object} conversations - Conversations to store
 * @param {Function} progressCallback - Optional callback for progress updates
 * @returns {Promise<Object>} Results of the storage operation
 */
export async function storeConversations(conversations, progressCallback) {
  return dbManager.storeConversations(conversations, progressCallback);
}

/**
 * Get conversations with filtering options
 * @param {Object} options - Query options
 * @returns {Promise<Array>} Conversations matching the query
 */
export async function getConversations(options) {
  return dbManager.getConversations(options);
}

/**
 * Get a conversation by ID
 * @param {string} conversationId - The conversation ID
 * @returns {Promise<Object>} The conversation
 */
export async function getConversationById(conversationId) {
  return dbManager.getConversationById(conversationId);
}

/**
 * Clear all data from the database
 * @returns {Promise<void>}
 */
export async function clearDatabase() {
  return dbManager.clearDatabase();
}

/**
 * Check if there are any conversations in the database
 * @returns {Promise<boolean>} Whether there are conversations
 */
export async function hasConversations() {
  return dbManager.hasConversations();
}
