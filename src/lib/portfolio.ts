import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getSession } from "@/lib/auth";
import { getUser } from "@/lib/users";
import { isWorkspaceUser } from "@/lib/access";

export type PortfolioProject = {
  images: { id: string; url: string }[];
  id: number;
  title: string;
  description: string;
  technologies: string;
  demo_url: string;
  source_url: string;
};

export async function canEditPortfolio() {
  const session = await getSession();
  if (!session) return false;
  const user = await getUser(session.id);
  return !!user && isWorkspaceUser(user.username);
}

export async function getPortfolioProjects(): Promise<PortfolioProject[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("app_portfolio_projects")
    .select("id,title,description,technologies,demo_url,source_url")
    .order("created_at", { ascending: false });
  if (error) throw error;
  const images: { id: string; project_id: number; storage_path: string }[] = [];
  // Fetch every page; Supabase's default row limit must not truncate galleries.
  for (let offset = 0; ; offset += 500) {
    const { data: rows, error: imageError } = await getSupabaseAdmin()
      .from("app_portfolio_images").select("id,project_id,storage_path")
      .order("created_at").order("id").range(offset, offset + 499);
    if (imageError) throw imageError;
    images.push(...(rows ?? []));
    if (!rows || rows.length < 500) break;
  }
  return (data ?? []).map(project => ({ ...project, images: images
    .filter(image => image.project_id === project.id)
    .map(image => ({ id: image.id, url: getSupabaseAdmin().storage.from("portfolio-images").getPublicUrl(image.storage_path).data.publicUrl })) }));
}
