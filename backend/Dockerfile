FROM node:22-alpine AS base
ENV NODE_ENV=production
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY src ./src
COPY seeds ./seeds
USER node

# Imagen de los Nodos de Aplicación: no contiene suites ni utilidades de reset.
FROM base AS runtime
USER root
RUN rm -rf /app/src/testing /app/src/reset-test-data.js /app/src/mint-dev-token.js
USER node
EXPOSE 3000
CMD ["node", "src/server.js"]

# Imagen temporal de pruebas: dispone de fixtures, reset y herramientas de test.
FROM base AS testing
COPY tests ./tests
CMD ["npm", "run", "test:st"]
