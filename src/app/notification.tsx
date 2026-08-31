"use client";
import { useEffect, useRef } from "react";
import Swal from "sweetalert2";
export function Notification({success,error}:{success?:string;error?:string}){const shown=useRef(false);useEffect(()=>{if(shown.current||(!success&&!error))return;shown.current=true;void Swal.fire({icon:error?"error":"success",title:error?"เกิดข้อผิดพลาด":"สำเร็จ",text:error||success,confirmButtonText:"ตกลง",confirmButtonColor:error?"#a93325":"#1f6b48",customClass:{popup:"app-swal"}})},[success,error]);return null}
