export function DiscordUserIdField({ defaultValue = "" }: { defaultValue?: string }) {
  return (
    <label>
      Discord User ID <span>(ไม่บังคับ)</span>
      <input
        name="discord_user_id"
        type="text"
        inputMode="numeric"
        pattern="[0-9]{17,20}"
        minLength={17}
        maxLength={20}
        defaultValue={defaultValue}
        placeholder="เช่น 123456789012345678"
        aria-describedby="discord-user-id-help"
      />
      <small id="discord-user-id-help">
        ใน Discord เปิด Settings → Advanced → Developer Mode แล้วคลิกขวาที่ผู้ใช้ → Copy User ID
        นำเลขมาวางเพื่อแท็กผู้รับผิดชอบเมื่อแจ้งเตือนงาน หรือเว้นว่างเพื่อไม่แท็ก
      </small>
    </label>
  );
}
