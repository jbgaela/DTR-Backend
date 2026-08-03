FROM node:24.18.0-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --omit=dev --ignore-scripts
COPY src ./src
COPY scripts ./scripts
COPY templates ./templates
ENV NODE_ENV=production
ENV PORT=10000
EXPOSE 10000
USER node
CMD ["npm", "start"]
