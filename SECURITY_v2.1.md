# Security Enhancements v2.1

## Implemented Security Improvements

### 1. Extended Session Duration (3-7 Days)
- **Remember Me Cookie**: Extended from 3 to **7 days**
- **Permanent Session**: Extended from 3 to **7 days**
- Located: `backend/config.py`

```python
REMEMBER_COOKIE_DURATION = timedelta(days=7)
PERMANENT_SESSION_LIFETIME = timedelta(days=7)
```

Users can stay logged in for up to 7 days without re-authentication when using "Remember Me".

---

### 2. Admin Privilege Escalation Protection

#### A. Database Validation Decorator
Added `@admin_required` decorator that **always validates admin status from database**, not from session/token.

**File**: `backend/security.py`

```python
@admin_required
def admin_route():
    # Only accessible if user.is_admin == True IN DATABASE
    ...
```

**Why this matters:**
- Prevents session manipulation attacks
- Prevents JWT token tampering
- Always fetches fresh user data from database before granting admin access

#### B. Profile Update Protection
Added explicit validation to block privilege escalation attempts via profile updates.

**File**: `backend/app.py` - `/profile/update` route

```python
# SECURITY: Block any attempt to modify is_admin or privileged fields
if 'is_admin' in data or 'can_view_groups' in data:
    logger.warning(f"Privilege escalation attempt by user {current_user.id}")
    return jsonify({'success': False, 'message': 'Pristup odbijen'}), 403
```

Users **cannot** modify their own admin status through any form submission or API call.

#### C. Admin Operations Use Database Validation
Key admin operations now use `validate_admin_status()` function:

**Protected operations:**
- `/admin/users/add` - User creation
- `/admin/users/<id>/toggle-admin` - Toggle admin status
- All other admin panel routes

**Implementation:**
```python
if not validate_admin_status(current_user.id):
    logger.warning(f"Unauthorized attempt by user {current_user.id}")
    return redirect(url_for('dashboard'))
```

---

### 3. Attack Vectors Blocked

#### ❌ Session Token Manipulation
**Attack**: User modifies Flask session cookie to set `is_admin=True`
**Protection**: `@admin_required` re-validates from database every request

#### ❌ Form Injection
**Attack**: User submits `is_admin=true` in profile update form
**Protection**: Explicit check blocks privileged field modifications

#### ❌ JSON API Injection  
**Attack**: User sends `{"is_admin": true}` in `/profile/update` JSON body
**Protection**: Explicit check rejects requests with privileged fields

#### ❌ Database Session Reuse
**Attack**: User modifies local database session object
**Protection**: `validate_admin_status()` creates fresh DB query

---

### 4. Audit Logging

All admin privilege changes are logged to `AuditLog`:
- User creation with admin flag
- Admin status toggles
- Unauthorized access attempts

**Log entries include:**
- User ID who performed action
- IP address  
- User agent
- Timestamp
- Action details

---

### 5. User Model Security

#### get_id() Override
Added explicit `get_id()` method to always return string user ID.

**File**: `backend/models.py`

```python
def get_id(self):
    """Override get_id to always return string of user ID"""
    return str(self.id)
```

This ensures Flask-Login user loading works correctly and consistently.

---

## Security Checklist

✅ Session duration extended to 7 days  
✅ Admin status validated from database on every admin request  
✅ Profile updates block privileged field modifications  
✅ User creation validates creator is admin  
✅ Admin toggle validates requester is admin  
✅ All admin actions audit logged  
✅ Session manipulation blocked  
✅ Form injection blocked  
✅ JSON injection blocked  

---

## Security Testing Recommendations

### Test Case 1: Session Manipulation
1. Login as regular user
2. Inspect Flask session cookie
3. Modify `is_admin` to `true`
4. Try accessing `/admin/users`
5. **Expected**: Access denied, warning logged

### Test Case 2: Form Injection
1. Login as regular user
2. Open profile update form
3. Add hidden input: `<input name="is_admin" value="true">`
4. Submit form
5. **Expected**: Access denied (403), attempt logged

### Test Case 3: JSON API Injection
1. Login as regular user
2. Send POST to `/profile/update`:
   ```json
   {
     "username": "test",
     "email": "test@example.com",
     "is_admin": true
   }
   ```
3. **Expected**: Access denied (403), attempt logged

### Test Case 4: Remember Me Duration
1. Login with "Remember Me" checked
2. Check cookie expiration
3. **Expected**: Cookie expires in 7 days
4. Wait 24 hours, access site
5. **Expected**: Still logged in

---

## Deployment Notes

### Environment Variables (No Changes Required)
Existing environment variables continue to work:
- `SECRET_KEY` - Session encryption key
- `SESSION_COOKIE_SECURE` - Enable HTTPS-only cookies (production)
- `SESSION_COOKIE_HTTPONLY` - Prevent JavaScript cookie access
- `SESSION_COOKIE_SAMESITE` - CSRF protection

### Migration
**No database migrations required** - all changes are code-level only.

### Update Command
```bash
cd /opt/WOL-manager
./update_deploy.sh
```

---

## Performance Impact

**Minimal overhead:**
- Admin validation adds 1 database query per admin request
- Query is indexed on `user.id` (primary key) - extremely fast
- Non-admin users experience no performance change

**Estimated overhead**: <5ms per admin request

---

## Security Trade-offs

### ✅ Benefits
- Eliminates privilege escalation attacks
- Protects against session manipulation
- Provides audit trail of all admin actions
- Extends user session for better UX

### ⚠️ Considerations
- Slightly increased database load (negligible)
- Longer sessions increase risk if device is compromised
  - Mitigated by: HTTPONLY cookies, SECURE cookies (HTTPS), SameSite protection

---

## Future Security Enhancements (Optional)

### Consider implementing:
1. **Two-Factor Authentication (2FA)** for admin accounts
2. **IP Whitelist** for admin panel access
3. **Brute-force protection** on admin login attempts
4. **Session invalidation** on password change
5. **CSRF tokens** on all state-changing operations
6. **Content Security Policy (CSP)** headers (already partially implemented)

---

## Contact & Support

For security issues or questions:
- Check logs: `docker logs wol-backend`
- Audit log table: `AuditLog` in database
- Security warnings: Look for "Unauthorized" in logs

**Last Updated**: 2026-02-26  
**Version**: v2.1
