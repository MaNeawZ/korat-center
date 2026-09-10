import { notFound } from "next/navigation";
import { updateOwnProfile } from "@/app/actions";
import { DiscordUserIdField } from "@/app/discord-user-id-field";
import { ImagePicker } from "@/app/image-picker";
import { Notification } from "@/app/notification";
import { requireUser } from "@/lib/auth";
import { getUser } from "@/lib/users";
import { SaveButton } from "./save-button";

type Props = {
  searchParams: Promise<{ error?: string; success?: string }>;
};

export default async function Settings({ searchParams }: Props) {
  const actor = await requireUser();
  const user = await getUser(actor.id);
  if (!user) notFound();
  const { error, success } = await searchParams;

  return (
    <main className="shell narrow">
      <Notification error={error} success={success} />
      <section className="panel edit-panel">
        <div className="section-heading">
          <span>ACCOUNT</span>
          <div>
            <h1>ตั้งค่าบัญชี</h1>
            <p>@{user.username}</p>
          </div>
        </div>
        <form action={updateOwnProfile} className="stack-form">
          <label>
            ชื่อ
            <input name="name" required maxLength={100} autoComplete="name" defaultValue={user.name} />
          </label>
          <label>
            อีเมล
            <input name="email" type="email" required maxLength={191} autoComplete="email" defaultValue={user.email} />
          </label>
          <DiscordUserIdField defaultValue={user.discord_user_id ?? ""} />
          <ImagePicker key={user.image_b64 ?? ""} defaultValue={user.image_b64 ?? ""} />
          <div className="form-actions">
            <SaveButton />
          </div>
        </form>
      </section>
    </main>
  );
}
