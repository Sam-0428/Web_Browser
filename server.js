const express = require('express');
const axios = require('axios');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function normalizeUrl(url) {
  url = url.trim();
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = 'https://' + url;
  }
  return url;
}

function isValidUrl(url) {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

app.post('/fetch', async (req, res) => {
  let { url } = req.body;

  if (!url || url.trim() === '') {
    return res.status(400).json({ error: 'Please enter a URL.' });
  }

  url = normalizeUrl(url);

  if (!isValidUrl(url)) {
    return res.status(400).json({ error: 'Invalid URL. Please enter a valid web address.' });
  }

  try {
    const response = await axios.get(url, {
      timeout: 10000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; WebBrowser/1.0)',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
      maxRedirects: 5,
    });

    const contentType = response.headers['content-type'] || '';
    const finalUrl = response.request?.res?.responseUrl || url;

    let content = response.data;
    if (typeof content === 'string' && contentType.includes('text/html')) {
      const baseTag = `<base href="${finalUrl}">`;
      content = content.replace(/<head([^>]*)>/i, `<head$1>${baseTag}`);
      if (!content.includes('<base')) {
        content = baseTag + content;
      }
    }

    res.json({ success: true, content, finalUrl, contentType, statusCode: response.status });
  } catch (err) {
    let message = 'Failed to load the page.';
    if (err.code === 'ECONNREFUSED') message = 'Connection refused. The server may be down.';
    else if (err.code === 'ENOTFOUND') message = 'Domain not found. Check the URL and try again.';
    else if (err.code === 'ETIMEDOUT' || err.code === 'ECONNABORTED') message = 'Request timed out.';
    else if (err.response?.status === 403) message = 'Access forbidden (403). This site blocks external requests.';
    else if (err.response?.status === 404) message = 'Page not found (404). The URL may be incorrect.';
    else if (err.response?.status >= 500) message = `Server error (${err.response.status}).`;
    else if (err.message) message = err.message;
    res.status(500).json({ error: message });
  }
});

app.listen(PORT, () => {
  console.log(`🌐 Browser app running at http://localhost:${PORT}`);
});