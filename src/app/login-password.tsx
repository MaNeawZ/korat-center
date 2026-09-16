"use client";

import { useState } from "react";
import { LoginIcon } from "./login-icon";
import styles from "./login.module.css";

export function LoginPassword() {
  const [visible, setVisible] = useState(false);
  return (
    <div className={styles.field}>
      <label htmlFor="login-password">รหัสผ่าน</label>
      <div className={styles.inputWrap}>
        <LoginIcon name="lock" />
        <input
          id="login-password"
          type={visible ? "text" : "password"}
          name="password"
          required
          autoComplete="current-password"
          placeholder="กรอกรหัสผ่านของคุณ"
          className={styles.passwordInput}
        />
        <button
          type="button"
          className={styles.passwordToggle}
          aria-label={visible ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
          aria-pressed={visible}
          aria-controls="login-password"
          onClick={() => setVisible(!visible)}
        >
          <LoginIcon name={visible ? "eyeOff" : "eye"} />
        </button>
      </div>
    </div>
  );
}
