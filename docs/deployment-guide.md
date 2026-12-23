# PrepEdge Deployment Guide

## Prerequisites

- Node.js 18+ and npm
- MongoDB database (local or cloud)
- Domain name (for production)
- SSL certificate (Let's Encrypt recommended)

## Environment Setup

### 1. Clone and Install
```bash
git clone <your-repo-url>
cd prepedge
npm install
```

### 2. Environment Variables
Create `.env.local` with all required variables:

```bash
# Database
MONGODB_URI=mongodb://127.0.0.1:27017/prepedge?replicaSet=rs0

# Authentication
JWT_ACCESS_SECRET=your-super-secure-access-secret-here
JWT_REFRESH_SECRET=your-super-secure-refresh-secret-here
NEXTAUTH_SECRET=your-nextauth-secret-here
NEXTAUTH_URL=https://yourdomain.com
ADMIN_SECRET=your-admin-secret-here

# OAuth (Optional)
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GITHUB_CLIENT_ID=your-github-client-id
GITHUB_CLIENT_SECRET=your-github-client-secret

# Email
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password

# AI
GROQ_API_KEY=your-groq-api-key

# Payments
RAZORPAY_KEY_ID=your-razorpay-key-id
RAZORPAY_KEY_SECRET=your-razorpay-key-secret

# URLs
NEXT_PUBLIC_BASE_URL=https://yourdomain.com
```

### 3. Database Setup
No seed step is needed. Interview questions are generated when the question bank is empty.

## Production Deployment

### Option 1: Vercel (Recommended for Next.js)

1. **Connect Repository**
   - Import your GitHub repository to Vercel
   - Configure environment variables in Vercel dashboard

2. **Database**
   - Use MongoDB Atlas for cloud database
   - Update `MONGODB_URI` with Atlas connection string

3. **Domain**
   - Add custom domain in Vercel
   - Configure DNS records

4. **Deploy**
   ```bash
   git push origin main
   ```

### Option 2: Docker + VPS

1. **Create Dockerfile**
```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .

RUN npm run build

EXPOSE 3000

CMD ["npm", "start"]
```

2. **Create docker-compose.yml**
```yaml
version: '3.8'

services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - MONGODB_URI=mongodb://mongo:27017/prepedge
    depends_on:
      - mongo

  mongo:
    image: mongo:6.0
    volumes:
      - mongo_data:/data/db
    ports:
      - "27017:27017"

volumes:
  mongo_data:
```

3. **Deploy**
```bash
docker-compose up -d
```

## Performance Optimization

### 1. Build Optimization
```bash
# Analyze bundle size
npm install --save-dev @next/bundle-analyzer
```

### 2. Database Indexing
Ensure these indexes are created:
```javascript
// User email index (already exists)
// Session indexes
// Booking date indexes
// Notification user indexes
```

### 3. Caching Strategy
- Use Redis for session storage (optional)
- Implement API response caching
- Use CDN for static assets

## Monitoring & Maintenance

### 1. Error Monitoring
```bash
# Install Sentry for error tracking
npm install @sentry/nextjs
```

### 2. Performance Monitoring
- Use built-in Performance Monitor component (development only)
- Monitor Core Web Vitals
- Set up uptime monitoring

### 3. Backup Strategy
```bash
# MongoDB backup script
mongodump --db prepedge --out /path/to/backup/$(date +%Y%m%d)

# Automated backup with cron
0 2 * * * /path/to/backup-script.sh
```

## Security Checklist

- [ ] Environment variables properly configured
- [ ] Admin routes protected
- [ ] Input validation with Zod schemas
- [ ] Rate limiting implemented
- [ ] HTTPS enabled
- [ ] CORS properly configured
- [ ] Sensitive data encrypted
- [ ] Regular dependency updates

## Troubleshooting

### Common Issues

1. **Build Failures**
   - Check Node.js version compatibility
   - Verify all environment variables are set
   - Check for TypeScript errors

2. **Database Connection Issues**
   - Verify MongoDB URI format
   - Check network connectivity
   - Ensure database user has proper permissions

3. **OAuth Configuration**
   - Verify callback URLs in OAuth provider settings
   - Check client ID and secret accuracy
   - Ensure NEXTAUTH_URL matches domain

4. **Payment Integration**
   - Use Razorpay test mode for development
   - Verify webhook endpoints
   - Check payment flow logs

### Logs and Debugging

```bash
# View application logs
npm run dev  # Development
npm run start  # Production logs via hosting platform

# Database connection test
node -e "require('./lib/db').connectDB().then(() => console.log('DB connected'))"
```

## Scaling Considerations

### Horizontal Scaling
- Use Redis for session storage
- Implement database read replicas
- Use CDN for static assets

### Vertical Scaling
- Monitor memory usage
- Optimize database queries
- Implement caching layers

### Cost Optimization
- Choose appropriate hosting plan
- Monitor API usage
- Optimize bundle size