# ValorERP Deployment Guide 🚀

> **Complete step-by-step guide for deploying ValorERP to Vercel or Netlify with Tailwind CSS v4**

## 📋 Table of Contents
- [Prerequisites](#prerequisites)
- [Database Setup (HostGator)](#database-setup-hostgator)
- [Environment Configuration](#environment-configuration)
- [Deployment Options](#deployment-options)
  - [Option 1: Vercel Deployment](#option-1-vercel-deployment-recommended)
  - [Option 2: Netlify Deployment](#option-2-netlify-deployment)
- [Post-Deployment Setup](#post-deployment-setup)
- [Troubleshooting](#troubleshooting)

---

## ✅ Prerequisites

Before deploying, ensure you have:

- [ ] ValorERP project with Tailwind CSS v4 (✅ Already done)
- [ ] Git repository (GitHub/GitLab/Bitbucket)
- [ ] Database access details from HostGator
- [ ] Domain/subdomain (optional)

---

## 🗄️ Database Setup (HostGator)

### Step 1: Prepare Database Connection

Your HostGator database details:
- **Host**: `gator4410.hostgator.com`
- **Port**: `3306` (default MySQL port)
- **Database Name**: [Your database name from cPanel]
- **Username**: [Your database username]
- **Password**: [Your database password]

### Step 2: Update Database Schema

1. **Access cPanel MySQL**:
   ```
   https://gator4410.hostgator.com:2083
   ```

2. **Get your database credentials from cPanel**:
   - Database Name: Usually `cpanel_username_database_name`
   - Username: Usually `cpanel_username_dbuser`
   - Password: Your database password
   - Host: `gator4410.hostgator.com`
   - Port: `3306`

3. **Format your DATABASE_URL correctly**:
   ```bash
   # Basic format (replace with your actual credentials):
   DATABASE_URL="mysql://cpanel_username_dbuser:your_password@gator4410.hostgator.com:3306/cpanel_username_dbname"
   
   # If password contains special characters, URL encode them:
   # @ becomes %40
   # # becomes %23
   # ! becomes %21
   # ( becomes %28
   # ) becomes %29
   # + becomes %2B
   
   # Example with encoded password:
   DATABASE_URL="mysql://cnbezvte_valoruser:4%23Uq6%28b%21r%2Brg@gator4410.hostgator.com:3306/cnbezvte_valorerp"
   ```

4. **Test connection locally**:
   ```bash
   # Update your .env with the correct DATABASE_URL
   # Then test with Prisma:
   npx prisma db push
   
   # This will create all tables in your HostGator database
   ```

5. **Run Prisma migrations**:
   ```bash
   # Generate Prisma client
   npx prisma generate
   
   # Deploy database schema to HostGator
   npx prisma db push
   ```

6. **Seed initial data** (if needed):
   ```bash
   npm run db:seed
   ```

---

## ⚙️ Environment Configuration

### Step 1: Create Production Environment Variables

Create a `.env.production` file with:

```env
# Database
DATABASE_URL="mysql://username:password@gator4410.hostgator.com:3306/database_name"

# Authentication
NEXTAUTH_SECRET="your-super-secure-random-string-here"
NEXTAUTH_URL="https://your-domain.vercel.app"

# App Configuration
NEXT_PUBLIC_APP_NAME="ValorERP"
NEXT_PUBLIC_APP_VERSION="1.0.0"

# Email (if using email features)
EMAIL_FROM="noreply@yourdomain.com"
EMAIL_SERVER_HOST="your-smtp-host"
EMAIL_SERVER_PORT=587
EMAIL_SERVER_USER="your-smtp-username"
EMAIL_SERVER_PASSWORD="your-smtp-password"

# File Upload (if using file storage)
UPLOAD_DIRECTORY="/tmp/uploads"
MAX_FILE_SIZE=10485760

# Security
CORS_ORIGIN="https://your-domain.vercel.app"
```

### Step 2: Generate Secure Secrets

```bash
# Generate a secure NEXTAUTH_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 🚀 Deployment Options

## Option 1: Vercel Deployment (Recommended)

### Why Vercel?
- ✅ Excellent Next.js support
- ✅ Built-in Tailwind CSS v4 support
- ✅ Automatic deployments
- ✅ Edge functions
- ✅ Free tier available

### Step-by-Step Vercel Deployment

#### 1. Prepare Your Repository

```bash
# Ensure your code is committed
git add .
git commit -m "Prepare for Vercel deployment with Tailwind v4"
git push origin main
```

#### 2. Deploy to Vercel

**Option A: Vercel CLI**
```bash
# Install Vercel CLI
npm i -g vercel

# Login to Vercel
vercel login

# Deploy
vercel

# Follow prompts:
# - Set up and deploy? Y
# - Which scope? [Select your account]
# - Found project? N
# - Link to existing project? N
# - Project name: valorerp
# - Directory: ./
# - Override settings? Y
# - Framework Preset: Next.js
# - Root Directory: ./
# - Build Command: npm run build
# - Install Command: npm install
# - Output Directory: [Leave default]
```

**Option B: Vercel Dashboard**
1. Go to [vercel.com](https://vercel.com)
2. Click "New Project"
3. Import your Git repository
4. Configure project:
   - **Framework Preset**: Next.js
   - **Root Directory**: `./`
   - **Build Command**: `npm run build`
   - **Install Command**: `npm install`

#### 3. Configure Environment Variables

In Vercel Dashboard:
1. Go to Project → Settings → Environment Variables
2. Add all variables from your `.env.production`:

| Name | Value | Environment |
|------|-------|-------------|
| `DATABASE_URL` | `mysql://username:password@gator4410.hostgator.com:3306/database_name` | Production, Preview |
| `NEXTAUTH_SECRET` | `your-generated-secret` | Production, Preview |
| `NEXTAUTH_URL` | `https://your-project.vercel.app` | Production |
| `NEXT_PUBLIC_APP_NAME` | `ValorERP` | All |

#### 4. Vercel Deployment Settings

Create `vercel.json` in your project root:

```json
{
  "framework": "nextjs",
  "buildCommand": "npm run build",
  "installCommand": "npm install",
  "regions": ["iad1"],
  "functions": {
    "app/api/**/*.ts": {
      "maxDuration": 30
    }
  },
  "env": {
    "NEXT_TELEMETRY_DISABLED": "1"
  }
}
```

---

## Option 2: Netlify Deployment

### Why Netlify?
- ✅ Great for static sites
- ✅ Edge functions support
- ✅ Form handling
- ✅ Free tier available

### Step-by-Step Netlify Deployment

#### 1. Install Netlify CLI

```bash
npm install -g netlify-cli
netlify login
```

#### 2. Configure Netlify

Create `netlify.toml` in your project root:

```toml
[build]
  publish = ".next"
  command = "npm run build"

[build.environment]
  NODE_VERSION = "18"
  NPM_VERSION = "9"

[[plugins]]
  package = "@netlify/plugin-nextjs"

[functions]
  directory = "netlify/functions"

[[redirects]]
  from = "/api/*"
  to = "/.netlify/functions/:splat"
  status = 200

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

#### 3. Deploy to Netlify

```bash
# Initialize Netlify site
netlify init

# Deploy
netlify deploy --prod
```

#### 4. Configure Environment Variables

In Netlify Dashboard:
1. Go to Site Settings → Environment Variables
2. Add all production environment variables

---

## 🔧 Post-Deployment Setup

### Step 1: Database Migration

After successful deployment:

```bash
# Run this locally with production DATABASE_URL
DATABASE_URL="mysql://username:password@gator4410.hostgator.com:3306/database_name" npx prisma db push

# Or use a deployment script
```

### Step 2: Verify Deployment

Check these URLs after deployment:
- [ ] `https://your-domain.vercel.app` - Homepage loads
- [ ] `https://your-domain.vercel.app/dashboard` - Dashboard accessible
- [ ] `https://your-domain.vercel.app/api/settings` - API working
- [ ] `https://your-domain.vercel.app/api/auth/me` - Auth working

### Step 3: Custom Domain (Optional)

**For Vercel:**
1. Go to Project → Settings → Domains
2. Add your custom domain
3. Configure DNS records

**For Netlify:**
1. Go to Site Settings → Domain Management
2. Add custom domain
3. Configure DNS records

---

## 🚨 Troubleshooting

### Common Issues and Solutions

#### 1. Build Failures

**Error**: `Module not found` or Tailwind compilation errors
```bash
# Solution: Clear cache and rebuild
rm -rf .next node_modules
npm install
npm run build
```

#### 2. Database Connection Issues

**Error**: `Can't reach database server` or `invalid port number in database URL`

**Common HostGator Connection Issues:**

1. **Incorrect URL format** - Most common issue:
   ```bash
   # ❌ WRONG - Extra %40 before hostname:
   DATABASE_URL="mysql://username:password%40hostname:3306/database"
   
   # ✅ CORRECT - Only one @ symbol:
   DATABASE_URL="mysql://username:password@gator4410.hostgator.com:3306/database_name"
   ```

2. **Special characters in password** - Must be URL encoded:
   ```bash
   # If your password is: MyPass@123#Test
   # URL encode it as: MyPass%40123%23Test
   DATABASE_URL="mysql://username:MyPass%40123%23Test@gator4410.hostgator.com:3306/database_name"
   ```

3. **HostGator-specific connection format**:
   ```bash
   # Standard HostGator format:
   DATABASE_URL="mysql://cpanel_user:password@gator4410.hostgator.com:3306/cpanel_database"
   
   # With SSL (if required):
   DATABASE_URL="mysql://cpanel_user:password@gator4410.hostgator.com:3306/cpanel_database?ssl=true&sslaccept=strict"
   
   # With connection pool:
   DATABASE_URL="mysql://cpanel_user:password@gator4410.hostgator.com:3306/cpanel_database?connection_limit=5"
   ```

4. **Test connection locally first**:
   ```bash
   # Test with Prisma:
   npx prisma db push
   
   # Test with direct connection:
   mysql -h gator4410.hostgator.com -P 3306 -u your_username -p your_database
   ```

#### 3. Environment Variables Not Working

- Ensure variables are set in deployment platform
- Check variable names (case-sensitive)
- Redeploy after adding new variables

#### 4. Tailwind CSS v4 Issues

**Error**: Styles not loading
```bash
# Verify globals.css has correct import
@import "tailwindcss";

# Check tailwind.config.js content paths
content: [
  "./app/**/*.{js,ts,jsx,tsx,mdx}",
  "./components/**/*.{js,ts,jsx,tsx,mdx}",
],
```

#### 5. API Routes Timing Out

- Increase function timeout in platform settings
- Optimize database queries
- Add proper error handling

---

## 📊 Performance Optimization

### 1. Build Optimization

```javascript
// next.config.ts
const nextConfig = {
  output: 'standalone',
  experimental: {
    optimizeCss: true,
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  },
}
```

### 2. Database Optimization

- Use connection pooling
- Add database indexes
- Optimize Prisma queries

### 3. Caching Strategy

```javascript
// Add to API routes
export const revalidate = 60; // ISR
export const runtime = 'edge'; // Edge runtime
```

---

## 🔐 Security Checklist

- [ ] Strong `NEXTAUTH_SECRET` generated
- [ ] Database credentials secured
- [ ] CORS configured properly
- [ ] Environment variables set correctly
- [ ] SSL/HTTPS enabled
- [ ] Rate limiting implemented (if needed)

---

## 📞 Support

If you encounter issues:

1. Check deployment platform logs
2. Verify environment variables
3. Test database connection
4. Review build output
5. Check API routes individually

---

## 🎉 Deployment Complete!

Once deployed successfully:
- ✅ Your ValorERP application is live
- ✅ Database is connected to HostGator
- ✅ Tailwind CSS v4 is working
- ✅ All features are functional

**Next Steps:**
- Set up monitoring
- Configure backups
- Plan for scaling
- Set up CI/CD pipeline

---

*Happy deploying! 🚀*