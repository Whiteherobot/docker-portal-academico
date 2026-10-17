FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
# El volumen de archivos se monta en /datos/archivos; el usuario node tiene que poder escribir ahí.
RUN mkdir -p /datos/archivos && chown node:node /datos/archivos
USER node
EXPOSE 3000
HEALTHCHECK --interval=5s --timeout=3s CMD wget -qO- http://127.0.0.1:3000/health || exit 1
CMD ["node", "src/servidor.js"]
