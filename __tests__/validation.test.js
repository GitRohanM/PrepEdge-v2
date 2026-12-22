import {
  parseWithSchema,
  registerSchema,
  loginSchema,
  contactSchema,
  razorpayOrderSchema,
  profileUpdateSchema,
  makeAdminSchema,
} from '@/lib/validation';

describe('validation', () => {
  describe('parseWithSchema', () => {
    it('returns success for valid payloads', () => {
      const r = parseWithSchema(loginSchema, { email: 'a@b.co', password: 'x' });
      expect(r.success).toBe(true);
      expect(r.data.email).toBe('a@b.co');
    });

    it('returns issues array on failure', () => {
      const r = parseWithSchema(loginSchema, { email: 'not-an-email' });
      expect(r.success).toBe(false);
      expect(Array.isArray(r.issues)).toBe(true);
      expect(r.message).toBeTruthy();
    });
  });

  describe('registerSchema', () => {
    it('accepts a minimal student registration', () => {
      const r = parseWithSchema(registerSchema, {
        name: 'Asha Patel',
        email: 'asha@example.com',
        password: 'S3cret!Pwd',
      });
      expect(r.success).toBe(true);
    });

    it('rejects short passwords', () => {
      const r = parseWithSchema(registerSchema, {
        name: 'Asha',
        email: 'asha@example.com',
        password: 'short',
      });
      expect(r.success).toBe(false);
    });

    it('trims and validates email', () => {
      const r = parseWithSchema(registerSchema, {
        name: 'Asha',
        email: '   asha@example.com   ',
        password: 'GoodPass1!',
      });
      expect(r.success).toBe(true);
      expect(r.data.email).toBe('asha@example.com');
    });
  });

  describe('contactSchema', () => {
    it('requires a message of at least 10 chars', () => {
      const r = parseWithSchema(contactSchema, {
        name: 'Test User',
        email: 'a@b.co',
        message: 'short',
      });
      expect(r.success).toBe(false);
    });

    it('defaults type and subject when not provided', () => {
      const r = parseWithSchema(contactSchema, {
        name: 'Test',
        email: 'a@b.co',
        message: 'This is a long enough message',
      });
      expect(r.success).toBe(true);
      expect(r.data.type).toBe('General');
      expect(r.data.subject).toBe('');
    });
  });

  describe('razorpayOrderSchema (security)', () => {
    it('does NOT accept amount or currency from the client', () => {
      const r = parseWithSchema(razorpayOrderSchema, {
        amount: 999,
        currency: 'IDR',
        serviceId: 'aaaaaaaaaaaaaaaaaaaaaaaa',
        slotId: 'bbbbbbbbbbbbbbbbbbbbbbbb',
      });
      // amount and currency are silently ignored — server sets them
      expect(r.success).toBe(true);
      expect(r.data.amount).toBeUndefined();
      expect(r.data.currency).toBeUndefined();
    });

    it('requires a 24-char hex serviceId', () => {
      const r = parseWithSchema(razorpayOrderSchema, { serviceId: 'short' });
      expect(r.success).toBe(false);
    });

    it('requires a slot, because checkout reserves it', () => {
      const r = parseWithSchema(razorpayOrderSchema, { serviceId: 'aaaaaaaaaaaaaaaaaaaaaaaa' });
      expect(r.success).toBe(false);
    });

    it('accepts a valid serviceId and slotId', () => {
      const r = parseWithSchema(razorpayOrderSchema, {
        serviceId: 'aaaaaaaaaaaaaaaaaaaaaaaa',
        slotId: 'bbbbbbbbbbbbbbbbbbbbbbbb',
      });
      expect(r.success).toBe(true);
    });
  });

  describe('profileUpdateSchema', () => {
    it('strips unknown keys via .strict()', () => {
      const r = parseWithSchema(profileUpdateSchema, {
        name: 'Asha',
        isAdmin: true,
        password: 'hacked',
      });
      // strict() rejects unknown keys, preventing privilege escalation via PUT
      expect(r.success).toBe(false);
    });

    it('caps phone length', () => {
      const longPhone = '1'.repeat(50);
      const r = parseWithSchema(profileUpdateSchema, { phone: longPhone });
      expect(r.success).toBe(false);
    });

    it('accepts an empty body (no fields to update)', () => {
      const r = parseWithSchema(profileUpdateSchema, {});
      expect(r.success).toBe(true);
    });
  });

  describe('makeAdminSchema', () => {
    it('requires a non-empty secret', () => {
      const r = parseWithSchema(makeAdminSchema, { email: 'a@b.co', secret: '' });
      expect(r.success).toBe(false);
    });
  });
});
