FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --chown=node:node server.js alagamart_railway.sql ./
COPY --chown=node:node public ./public
USER node
EXPOSE 3000
CMD ["npm", "start"]
