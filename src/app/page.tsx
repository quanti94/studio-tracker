import { hasSession } from "@/lib/auth";
import Login from "@/components/Login";
import Tracker from "@/components/Tracker";

export const dynamic = "force-dynamic";

export default async function Home() {
  return await hasSession() ? <Tracker /> : <Login />;
}
