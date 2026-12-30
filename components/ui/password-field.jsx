'use client';

import { useState } from 'react';
import { Eye, EyeOff, Check, Circle } from 'lucide-react';
import { MainSiteLink } from '@/components/ui/main-site-link';
import { PASSWORD_RULES } from '@/lib/accounts/password';

export function PasswordField({ id = 'password', value, onChange, label = 'Password', login = false, checklist = false }) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <div className="field-label">
        <label htmlFor={id}>{label}</label>
        {login && <MainSiteLink className="text-link" href="/forgot-password">Forgot password?</MainSiteLink>}
      </div>
      <div className="password-input">
        <input required id={id} name={id} type={visible ? 'text' : 'password'} autoComplete={login ? 'current-password' : 'new-password'}
          value={value} onChange={e => onChange(e.target.value)} placeholder={login ? 'Enter your password' : 'At least 8 characters'} />
        <button type="button" aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()} onClick={() => setVisible(!visible)}>
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {checklist && (
        <ul className="password-rules">
          {PASSWORD_RULES.map(rule => {
            const passed = rule.test(value);
            return <li key={rule.key} className={passed ? 'met' : ''}>
              {passed ? <Check size={14} aria-label="Met" /> : <Circle size={9} />} {rule.label}
            </li>;
          })}
        </ul>
      )}
    </div>
  );
}
