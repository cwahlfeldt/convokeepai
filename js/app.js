/**
 * ConvoKeep - Main Application
 * 
 * A simplified implementation that consolidates application initialization,
 * file upload handling, and database operations.
 */

import { initDb, storeConversations, hasConversations } from './database/index.js';
import { processFile } from './fileProcessor/index.js';
import { ui, resetDatabase } from './utils/index.js';

/**
 * Initialize the application
 */
async function init() {
  try {
    // Initialize database
    await initDb();


    // Set up UI event handlers
    setupUploadHandlers();
    setupModalHandlers();
    setupResetDbButton();

    // Check if Web Workers are supported
    updateWorkerStatusDisplay();

  } catch (error) {
    console.error('Failed to initialize application:', error);
    ui.showError('Failed to initialize application. Please check console for details.');
  }
}

/**
 * Set up file upload event handlers
 */
function setupUploadHandlers() {
  const dropArea = document.getElementById('drop-area');
  const fileInput = document.getElementById('file-input');

  if (!dropArea || !fileInput) return;

  // Prevent default drag behaviors
  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    dropArea.addEventListener(eventName, preventDefaults, false);
  });

  // Highlight drop area when dragging over it
  ['dragenter', 'dragover'].forEach(eventName => {
    dropArea.addEventListener(eventName, () => {
      dropArea.classList.add('active');
      dropArea.style.borderColor = 'var(--color-accent)';
    });
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropArea.addEventListener(eventName, () => {
      dropArea.classList.remove('active');
      dropArea.style.borderColor = '';
    });
  });

  // Handle dropped files
  dropArea.addEventListener('drop', (e) => {
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFile(files[0]);
    }
  });

  // Handle file selection via input
  fileInput.addEventListener('change', (e) => {
    const files = e.target.files;
    if (files.length > 0) {
      // Update the file label to show selected file name
      const fileLabel = document.querySelector('.file-input-label');
      if (fileLabel) {
        const fileName = files[0].name;
        const shortenedName = fileName.length > 20 ?
          fileName.substring(0, 15) + '...' + fileName.substring(fileName.lastIndexOf('.')) :
          fileName;
        fileLabel.textContent = shortenedName;
      }

      // Handle the file
      handleFile(files[0]);
    }
  });

  function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
  }
}

/**
 * Set up modal dialog event handlers
 */
function setupModalHandlers() {
  const modal = document.getElementById('upload-modal');
  const openModalBtn = document.getElementById('upload-button');
  const closeModalBtn = document.querySelector('.close-modal');

  if (!modal || !openModalBtn) return;

  // Open modal
  openModalBtn.addEventListener('click', () => {
    modal.style.display = 'block';
  });

  // Close modal with X button
  if (closeModalBtn) {
    closeModalBtn.addEventListener('click', () => {
      modal.style.display = 'none';
    });
  }

  // Close modal when clicking outside
  window.addEventListener('click', (event) => {
    if (event.target === modal) {
      modal.style.display = 'none';
    }
  });
}

/**
 * Set up database reset button
 */
function setupResetDbButton() {
  // Only handle the modal reset button here
  const resetDbBtn = document.getElementById('reset-db-btn');

  if (resetDbBtn) {
    // Remove any existing listeners by cloning
    const newBtn = resetDbBtn.cloneNode(true);
    resetDbBtn.parentNode.replaceChild(newBtn, resetDbBtn);
    
    // Add listener to the new button
    newBtn.addEventListener('click', handleResetDatabase);
  }
}

/**
 * Update the worker status display
 */
function updateWorkerStatusDisplay() {
  const workerStatus = document.getElementById('worker-status');

  if (workerStatus) {
    if (window.Worker) {
      workerStatus.innerHTML = '<span style="color: var(--ctp-green);">✓</span> Web Worker support available (will be used for large files)';
    } else {
      workerStatus.innerHTML = '<span style="color: var(--ctp-yellow);">⚠</span> Web Worker support not available (using main thread only)';
    }
  }
}

/**
 * Handle a selected or dropped file
 * @param {File} file - The file to process
 */
async function handleFile(file) {
  try {
    // Check file extension
    const fileExtension = file.name.split('.').pop().toLowerCase();
    if (!['zip', 'dms'].includes(fileExtension)) {
      throw new Error('Invalid file type. Please upload a .zip or .dms file.');
    }

    // Update UI
    ui.showProcessingStatus('Processing file...');
    ui.updateProgressBar(0);



    // Process the file
    const conversations = await processFile(file, updateProgress);

    if (!conversations || conversations.length === 0) {
      throw new Error('No valid conversations found in the file.');
    }



    // Store in database
    ui.showProcessingStatus(`Storing ${conversations.length} conversations in database (duplicates will be updated)...`);
    const result = await storeConversations(conversations, updateProgress);

    // Show success message with details about new vs. updated conversations
    const newCount = result.newConversations || 0;
    const updatedCount = result.updatedConversations || 0;

    if (updatedCount > 0) {
      ui.showSuccess(`Successfully processed ${conversations.length} conversations! (${newCount} new, ${updatedCount} updated)`);
    } else {
      ui.showSuccess(`Successfully processed and stored ${conversations.length} conversations!`);
    }

    // Reload page after a delay to show the new data
    setTimeout(() => window.location.reload(), 1500);
  } catch (error) {
    console.error('Error processing file:', error);
    ui.showError(`Error: ${error.message}`);
  }
}

/**
 * Update progress display
 * @param {number} percent - Progress percentage (0-100)
 */
function updateProgress(percent) {
  ui.updateProgressBar(percent);
}

/**
 * Handle reset database button click
 */
async function handleResetDatabase() {
  // Disable the reset button before we start
  const resetBtn = document.getElementById('reset-db-btn');
  if (resetBtn) resetBtn.disabled = true;
  
  // Use the centralized reset function
  await resetDatabase({
    onError: () => {
      // Re-enable the button on error
      if (resetBtn) resetBtn.disabled = false;
    }
  });
}

// Export init function for the main entry point
// No longer auto-initialize as this is handled by the main index.js

// Export functions for use in other modules
export { init, setupResetDbButton };