import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { EvaluationPosition } from "@/lib/evaluation-positions";
export type EmployeeEvaluation={id:number;evaluation_round:7|15|30|90;evaluation_date:string;evaluation_time:string;employee_code:string;employee_name:string;employee_position:EvaluationPosition|null;evaluation_details:string;evaluator_id:number;created_at:string;app_users:{name:string}|null};
export async function getEvaluations(){const{data,error}=await getSupabaseAdmin().from("app_employee_evaluations").select("*,app_users(name)").order("evaluation_date",{ascending:false}).order("evaluation_time",{ascending:false});if(error)throw error;return data as EmployeeEvaluation[]}
