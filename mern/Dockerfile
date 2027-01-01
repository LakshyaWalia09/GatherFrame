FROM node:24-slim
WORKDIR /app/mern
COPY mern/package*.json ./
RUN npm ci --omit=dev
COPY mern/*.mjs ./
COPY mern/routes/*.mjs ./routes/
COPY web/index.html web/theme-init.js web/react-app.js web/style.css web/gathering-stock.jpg /app/web/
RUN mkdir -p /data && chown node:node /data
USER node
ENV BIND_HOST=0.0.0.0
CMD ["node", "server.mjs"]
