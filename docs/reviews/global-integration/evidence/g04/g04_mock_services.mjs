import http from 'node:http';
import net from 'node:net';
import { writeFileSync } from 'node:fs';

const AI_PORT = Number(process.env.G04_AI_MOCK_PORT || 8011);
const SMTP_PORT = Number(process.env.G04_SMTP_PORT || 2525);
const LOG_PATH = process.env.G04_MOCK_LOG || 'docs/reviews/global-integration/evidence/g04/g04_mock_services.json';

const state = {
  aiRequests: [],
  smtpMessages: [],
};

function persist() {
  try {
    writeFileSync(LOG_PATH, JSON.stringify(state, null, 2));
  } catch {}
}

const aiServer = http.createServer((req, res) => {
  let body = '';
  req.on('data', chunk => { body += chunk; });
  req.on('end', () => {
    const authHeader = req.headers.authorization || '';
    const googleKey = req.headers['x-goog-api-key'] || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const token = bearerToken || String(googleKey).trim();
    const hasQaAuth = token.startsWith('qa-mock-');

    state.aiRequests.push({
      method: req.method,
      url: req.url,
      hasQaAuth,
      authScheme: bearerToken ? 'Bearer' : (googleKey ? 'x-goog-api-key' : 'none'),
      timestamp: new Date().toISOString(),
    });
    persist();

    res.setHeader('Content-Type', 'application/json');
    if (!hasQaAuth) {
      res.writeHead(401);
      res.end(JSON.stringify({ error: { message: 'QA mock credential required' } }));
      return;
    }
    if (req.method === 'GET' && req.url?.includes('/models')) {
      res.writeHead(200);
      res.end(JSON.stringify({
        data: [
          { id: 'mock-math12-tutor', object: 'model' },
          { id: 'mock-math12-fast', object: 'model' },
        ],
      }));
      return;
    }

    if (req.method === 'POST' && req.url?.includes('/chat/completions')) {
      let model = 'mock-math12-tutor';
      try { model = JSON.parse(body).model || model; } catch {}
      res.writeHead(200);
      res.end(JSON.stringify({
        id: `chatcmpl-g04-${Date.now()}`,
        object: 'chat.completion',
        model,
        choices: [{
          index: 0,
          message: {
            role: 'assistant',
            content: 'Để giải bài toán Toán 12 này, ta xét đạo hàm $f\'(x)$ và lập bảng biến thiên trên tập xác định.',
          },
          finish_reason: 'stop',
        }],
        usage: { prompt_tokens: 18, completion_tokens: 26, total_tokens: 44 },
      }));
      return;
    }

    res.writeHead(404);
    res.end(JSON.stringify({ error: { message: 'Unsupported mock route' } }));
  });
});

const smtpServer = net.createServer(socket => {
  socket.on('error', () => {});
  socket.write('220 localhost G04-SMTP-Sink\r\n');
  let buffer = '';
  let dataMode = false;
  let mailLines = [];

  socket.on('data', chunk => {
    buffer += chunk.toString('utf8');
    let idx;
    while ((idx = buffer.indexOf('\r\n')) !== -1) {
      const line = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);

      if (dataMode) {
        if (line === '.') {
          dataMode = false;
          state.smtpMessages.push({
            timestamp: new Date().toISOString(),
            raw: mailLines.join('\n'),
          });
          mailLines = [];
          persist();
          socket.write('250 OK\r\n');
        } else {
          mailLines.push(line);
        }
        continue;
      }

      const upper = line.toUpperCase();
      if (upper.startsWith('EHLO') || upper.startsWith('HELO')) {
        socket.write('250 localhost\r\n');
      } else if (upper.startsWith('MAIL FROM') || upper.startsWith('RCPT TO') || upper.startsWith('NOOP') || upper.startsWith('RSET')) {
        socket.write('250 OK\r\n');
      } else if (upper === 'DATA') {
        dataMode = true;
        socket.write('354 End data with <CR><LF>.<CR><LF>\r\n');
      } else if (upper === 'QUIT') {
        socket.write('221 Bye\r\n');
        socket.end();
      } else {
        socket.write('250 OK\r\n');
      }
    }
  });
});

aiServer.listen(AI_PORT, '127.0.0.1', () => {
  console.log(`G04 AI Mock listening on http://127.0.0.1:${AI_PORT}`);
});
smtpServer.listen(SMTP_PORT, '127.0.0.1', () => {
  console.log(`G04 SMTP Sink listening on 127.0.0.1:${SMTP_PORT}`);
});
persist();
