# WhatsApp AI Microservice

A Node.js microservice demonstrating seamless integration between the WhatsApp Web API (`whatsapp-web.js`) and conversational AI capabilities. 

## 🌟 Features

- **WhatsApp Session Management:** Automated QR generation and session persistence using `auth_session`.
- **Conversational AI Bridge:** Ready to integrate with LLM APIs to handle incoming messages intelligently.
- **RESTful API Endpoint:** Express-based server to orchestrate messaging events.

## 🛠️ Tech Stack

- **Runtime:** Node.js
- **Libraries:** Express, `whatsapp-web.js`, `qrcode-terminal`
- **Deployment:** Docker

## 🚀 Getting Started

1. Clone the repository.
2. Build and run using Docker:
   ```bash
   docker build -t whatsapp-ai-microservice .
   docker run -p 3000:3000 whatsapp-ai-microservice
   ```
3. Scan the QR code printed in the terminal to authenticate the session.
