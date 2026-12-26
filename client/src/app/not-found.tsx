import Link from "next/link";
import { Brand } from "@/components/brand";
export default function NotFound() {
  return <main className="fallback"><Brand /><h1>Page not found</h1>
    <Link href="/" className="btn primary">Return home</Link></main>;
}
