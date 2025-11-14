/**
 * Markdown Utilities
 * 
 * Functions for rendering and processing markdown.
 */

/**
 * Create a markdown renderer with proper configuration and security measures
 * @returns {Object} - Configured markdown renderer
 */
export function createMarkdownRenderer() {
  // Check if markdown-it is available
  if (!window.markdownit) {
    console.warn('markdown-it library not found');
    
    return {
      render: (text) => escapeHtml(text),
    };
  }
  
  // Create markdown renderer with strict security settings
  const md = window.markdownit({
    html: false,              // Disable HTML completely for security
    breaks: true,             // Convert \n to <br>
    linkify: false,           // Don't auto-convert text to links
    typographer: true,
    highlight: function (str, lang) {
      // Properly escape the code before highlighting
      const escapedStr = escapeHtml(str);
      
      // Syntax highlighting with highlight.js if available
      if (window.hljs) {
        try {
          // Only use specific languages and disable autodetection
          // This follows highlight.js security recommendations
          if (lang && isAllowedLanguage(lang) && window.hljs.getLanguage(lang)) {
            // Use the more secure highlightElement approach instead of direct string processing
            const tmpElement = document.createElement('code');
            tmpElement.className = `language-${lang}`;
            tmpElement.textContent = str; // Avoids innerHTML
            
            // Apply highlighting
            window.hljs.highlightElement(tmpElement);
            return tmpElement.outerHTML;
          } else {
            // If language is not specified or not allowed, just escape the code
            return `<pre><code>${escapedStr}</code></pre>`;
          }
        } catch (e) {
          console.warn('Error highlighting code:', e);
          return `<pre><code>${escapedStr}</code></pre>`;
        }
      }
      
      // Fallback if highlight.js is not available
      return `<pre><code>${escapedStr}</code></pre>`;
    },
  });
  
  // Enhanced link validation - only allow specific protocols
  md.validateLink = function(url) {
    const validProtocols = /^(https?|mailto):/i;
    return validProtocols.test(url);
  };
  
  // Disable potentially dangerous features
  md.disable(['image', 'html_inline', 'html_block']);
  
  return md;
}

/**
 * Check if a language is in our allowed list (security measure)
 * @param {string} lang - Language to check
 * @returns {boolean} - Whether the language is allowed
 */
function isAllowedLanguage(lang) {
  // List of allowed languages - add or remove as needed
  const allowedLanguages = [
    'javascript', 'js', 'python', 'py', 'html', 'css', 'json', 'markdown', 'md',
    'bash', 'shell', 'sh', 'typescript', 'ts', 'jsx', 'tsx', 'java', 'c', 'cpp',
    'csharp', 'cs', 'go', 'ruby', 'rb', 'rust', 'php', 'sql', 'xml', 'yaml', 'yml'
  ];
  
  return allowedLanguages.includes(lang.toLowerCase());
}

/**
 * Simple HTML escaping for security
 * @param {string} text - Text to escape
 * @returns {string} - Escaped text
 */
function escapeHtml(text) {
  if (!text) return '';
  
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Convert plain text to markdown with basic formatting
 * @param {string} text - Plain text to convert
 * @returns {string} - Text with markdown formatting
 */
export function textToMarkdown(text) {
  if (!text) return '';
  
  // Replace URLs with markdown links
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  text = text.replace(urlRegex, '[$1]($1)');
  
  // Add line breaks
  text = text.replace(/\n/g, '\n\n');
  
  return text;
}

/**
 * Strip markdown formatting from text
 * @param {string} markdown - Markdown text
 * @returns {string} - Plain text
 */
export function stripMarkdown(markdown) {
  if (!markdown) return '';
  
  return markdown
    // Remove headers
    .replace(/^#{1,6}\s+/gm, '')
    // Remove emphasis
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    // Remove links
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    // Remove code blocks
    .replace(/```[\s\S]*?```/g, '')
    // Remove inline code
    .replace(/`([^`]+)`/g, '$1')
    // Remove blockquotes
    .replace(/^>\s+/gm, '')
    // Remove horizontal rules
    .replace(/^(?:[-*_]){3,}$/gm, '')
    // Remove list markers
    .replace(/^[\s-*+]*\s+/gm, '');
}
