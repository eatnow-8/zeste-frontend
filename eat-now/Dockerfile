# =========================
# Stage 1: Build Angular app
# =========================
FROM node:18-alpine AS build-step
 
# Set working directory
WORKDIR /app
 
# Copy Angular workspace
COPY eat-now/package*.json ./eat-now/
 
# Install dependencies
RUN cd eat-now && npm install
 
# Copy rest of the Angular app
COPY eat-now ./eat-now
 
# Build Angular app
RUN cd eat-now && npx ng build --configuration production
 
# =========================
# Stage 2: Serve with Nginx
# =========================
FROM nginx:alpine
 
# Copy build output
COPY --from=build-step /app/eat-now/dist/eat-now/browser /usr/share/nginx/html
 
# Expose port
EXPOSE 80
 
CMD ["nginx", "-g", "daemon off;"]

