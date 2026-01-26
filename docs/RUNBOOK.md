# TaxHelper Runbook

Operational procedures for deployment, monitoring, and incident response.

## Deployment

### Prerequisites

- Vercel account with project configured
- Neon PostgreSQL database provisioned
- Environment variables configured in Vercel dashboard

### Deployment Procedure

1. **Pre-deployment checks**
   ```bash
   npm run lint
   npm test
   npm run build
   ```

2. **Database migrations** (if schema changed)
   ```bash
   npx prisma migrate deploy
   ```

3. **Deploy to Vercel**
   - Push to `main` branch for production
   - Push to feature branch for preview deployment

4. **Post-deployment verification**
   - Check Vercel deployment logs
   - Verify health endpoint: `GET /api/health`
   - Test critical flows: login, transactions, receipts

### Environment Variables

Required in production:
- `DATABASE_URL` - Neon connection string (pooled)
- `NEXTAUTH_SECRET` - 32+ character secret
- `NEXTAUTH_URL` - Production URL
- `OPENAI_API_KEY` - For receipt extraction
- `UPSTASH_REDIS_REST_URL` - Rate limiting
- `UPSTASH_REDIS_REST_TOKEN` - Rate limiting

## Monitoring

### Health Checks

| Endpoint | Expected | Description |
|----------|----------|-------------|
| `/api/health` | 200 OK | Basic health check |
| Database | < 100ms | Neon dashboard |
| Redis | < 50ms | Upstash dashboard |

### Key Metrics

- **API Response Times**: P50 < 200ms, P99 < 2s
- **Error Rate**: < 1% of requests
- **Rate Limit Hits**: Monitor for abuse patterns
- **LLM Costs**: Track via OpenAI dashboard

### Logs

- **Vercel Functions**: Vercel dashboard → Logs
- **Application Logs**: Structured JSON via `@/lib/logger`
- **Error Tracking**: Check for `level: "error"` in logs

## Common Issues

### Issue: Database Connection Errors

**Symptoms**: 500 errors, "Connection refused"

**Resolution**:
1. Check Neon dashboard for database status
2. Verify `DATABASE_URL` includes `?sslmode=require`
3. Check connection pooling settings
4. Review Neon compute scaling (may need wake-up)

### Issue: Receipt Processing Stuck

**Symptoms**: Jobs stay in QUEUED/PROCESSING status

**Resolution**:
1. Check circuit breaker state (may be OPEN)
2. Verify OpenAI API key is valid
3. Run manual processing:
   ```bash
   npm run cron:receipts
   ```
4. Check for rate limiting on OpenAI

### Issue: Rate Limiting Too Aggressive

**Symptoms**: 429 errors for legitimate users

**Resolution**:
1. Check Upstash Redis dashboard for rate limit config
2. Adjust limits in `src/lib/rate-limit.ts`
3. Consider user-specific overrides

### Issue: Insights Not Refreshing

**Symptoms**: Stale insights, cache not updating

**Resolution**:
1. Check `INSIGHT_CACHE_TTL_SECONDS` setting
2. Force refresh via API: `?forceRefresh=true`
3. Verify transaction timestamps are updating

### Issue: Auth Session Issues

**Symptoms**: Random logouts, session errors

**Resolution**:
1. Verify `NEXTAUTH_SECRET` matches across deployments
2. Check cookie domain settings
3. Clear browser cookies and retry

## Rollback Procedures

### Code Rollback

1. **Via Vercel Dashboard**
   - Go to Deployments
   - Find last known good deployment
   - Click "Promote to Production"

2. **Via Git**
   ```bash
   git revert HEAD
   git push origin main
   ```

### Database Rollback

1. **Schema changes** (Prisma migrations)
   ```bash
   npx prisma migrate resolve --rolled-back <migration_name>
   ```

2. **Data issues**
   - Contact Neon support for point-in-time recovery
   - Neon supports branching for safe testing

### Emergency Procedures

1. **Disable Feature**
   - Use environment variable feature flags
   - Redeploy with flag disabled

2. **Block Abusive User**
   - Add to rate limit blocklist
   - Or disable account via database

3. **Stop LLM Costs**
   - Invalidate OpenAI API key
   - Circuit breaker will auto-trip after failures

## Maintenance

### Regular Tasks

| Task | Frequency | Procedure |
|------|-----------|-----------|
| Dependency updates | Weekly | `npm audit`, update patch versions |
| Log review | Daily | Check for error patterns |
| Cost review | Weekly | OpenAI, Neon, Vercel usage |
| Backup verification | Monthly | Test Neon restore |

### Database Maintenance

```bash
# View database statistics
npx prisma studio

# Analyze slow queries
# Check Neon dashboard → Insights
```

### Cleanup Tasks

```bash
# Clear old receipt jobs (> 90 days, CONFIRMED status)
# Implement via scheduled job or manual query

# Clear expired cache entries
# Handled automatically by TTL
```
