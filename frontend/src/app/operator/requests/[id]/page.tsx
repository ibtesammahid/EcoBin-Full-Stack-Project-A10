"use client";

import { useParams } from "next/navigation";
import { RequestDetails } from "@/components/dashboard/request-tracking";

export default function Page() {
  const { id } = useParams<{id:string}>();
  return <RequestDetails workspace="operator" key={id} id={id}/>;
}
