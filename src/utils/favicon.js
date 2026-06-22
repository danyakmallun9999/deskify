/**
 * favicon.js
 * Scrapes and downloads high-quality favicons for the deskify CLI.
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const { colors } = require('./colors');
const { startSpinner, stopSpinner } = require('./spinner');

function parseUrlDetails(urlStr) {
  try {
    let cleanUrl = urlStr;
    if (!/^https?:\/\//i.test(urlStr)) {
      cleanUrl = 'https://' + urlStr;
    }
    const parsed = new URL(cleanUrl);
    const hostname = parsed.hostname;
    
    const segments = hostname.split('.');
    let nameDefault = 'Webapp';
    if (segments.length > 0) {
      const firstSegment = segments[0] === 'www' && segments.length > 1 ? segments[1] : segments[0];
      nameDefault = firstSegment.charAt(0).toUpperCase() + firstSegment.slice(1);
    }

    const escapedDomain = hostname.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regexDefault = `.*${escapedDomain}.*`;

    return {
      cleanUrl,
      hostname,
      nameDefault,
      regexDefault
    };
  } catch (e) {
    return {
      cleanUrl: urlStr,
      hostname: '',
      nameDefault: 'Webapp',
      regexDefault: '.*'
    };
  }
}

function downloadUrl(urlStr, outputPath, redirectCount = 0) {
  return new Promise((resolve) => {
    if (redirectCount > 5) {
      resolve(false);
      return;
    }
    
    try {
      https.get(urlStr, (response) => {
        if ([301, 302, 307, 308].includes(response.statusCode) && response.headers.location) {
          let redirectUrl = response.headers.location;
          if (redirectUrl.startsWith('/')) {
            const parsed = new URL(urlStr);
            redirectUrl = `${parsed.protocol}//${parsed.host}${redirectUrl}`;
          }
          resolve(downloadUrl(redirectUrl, outputPath, redirectCount + 1));
          return;
        }

        if (response.statusCode === 200) {
          const file = fs.createWriteStream(outputPath);
          response.pipe(file);
          file.on('finish', () => {
            file.close();
            resolve(true);
          });
        } else {
          resolve(false);
        }
      }).on('error', () => {
        resolve(false);
      });
    } catch (e) {
      resolve(false);
    }
  });
}

function getHtml(urlStr, redirectCount = 0) {
  return new Promise((resolve) => {
    if (redirectCount > 5) {
      resolve('');
      return;
    }

    try {
      https.get(urlStr, (response) => {
        if ([301, 302, 307, 308].includes(response.statusCode) && response.headers.location) {
          let redirectUrl = response.headers.location;
          if (redirectUrl.startsWith('/')) {
            const parsed = new URL(urlStr);
            redirectUrl = `${parsed.protocol}//${parsed.host}${redirectUrl}`;
          }
          resolve(getHtml(redirectUrl, redirectCount + 1));
          return;
        }
        
        if (response.statusCode !== 200) {
          resolve('');
          return;
        }
        
        let data = '';
        response.on('data', chunk => { data += chunk; });
        response.on('end', () => { resolve(data); });
      }).on('error', () => {
        resolve('');
      });
    } catch (e) {
      resolve('');
    }
  });
}

function extractIconUrl(html, baseUrl) {
  const matches = html.match(/<link[^>]*rel=["'](icon|shortcut icon|apple-touch-icon)["'][^>]*>/gi);
  if (matches) {
    for (const link of matches) {
      const hrefMatch = link.match(/href=["']([^"']+)["']/i);
      if (hrefMatch) {
        let href = hrefMatch[1];
        if (!/^https?:\/\//i.test(href)) {
          try {
            const parsed = new URL(baseUrl);
            if (href.startsWith('//')) {
              href = parsed.protocol + href;
            } else if (href.startsWith('/')) {
              href = `${parsed.protocol}//${parsed.host}${href}`;
            } else {
              const pathname = parsed.pathname.endsWith('/') ? parsed.pathname : path.dirname(parsed.pathname) + '/';
              href = `${parsed.protocol}//${parsed.host}${pathname}${href}`;
            }
          } catch (e) {
            continue;
          }
        }
        return href;
      }
    }
  }
  return null;
}

async function downloadFaviconFlow(targetUrl, domain, outputPath) {
  startSpinner('Fetching website favicon...');
  const googleUrl = `https://www.google.com/s2/favicons?sz=128&domain=${domain}`;
  let success = await downloadUrl(googleUrl, outputPath);
  if (success) {
    try {
      const stats = fs.statSync(outputPath);
      if (stats.size > 1000) {
        stopSpinner(true, 'Favicon downloaded successfully!');
        return true; 
      }
      fs.unlinkSync(outputPath);
    } catch (e) {}
  }

  try {
    const html = await getHtml(targetUrl);
    if (html) {
      const iconUrl = extractIconUrl(html, targetUrl);
      if (iconUrl) {
        success = await downloadUrl(iconUrl, outputPath);
        if (success) {
          stopSpinner(true, 'Favicon scraped and downloaded successfully!');
          return true;
        }
      }
    }
  } catch (e) {}

  try {
    const parsed = new URL(targetUrl);
    const fallbackUrl = `${parsed.protocol}//${parsed.host}/favicon.ico`;
    success = await downloadUrl(fallbackUrl, outputPath);
    if (success) {
      stopSpinner(true, 'Default favicon.ico downloaded successfully!');
      return true;
    }
  } catch (e) {}

  stopSpinner(false, 'Could not download favicon. Fallback to default Electron icon.');
  return false;
}

module.exports = {
  parseUrlDetails,
  downloadFaviconFlow
};
