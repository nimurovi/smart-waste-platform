import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PublicPage } from "./public-page";

type NoticeProps = {
  title: string;
  intro: string;
  sections: [string, string][];
};

export function NoticePage({ title, intro, sections }: NoticeProps) {
  return (
    <PublicPage>
      <main className="sw-notice-page">
        <Link href="/">
          <ArrowLeft size={16} aria-hidden />
          Back to home
        </Link>
        <h1>{title}</h1>
        <p>{intro}</p>
        {sections.map(([heading, content]) => (
          <section key={heading}>
            <h2>{heading}</h2>
            <p>{content}</p>
          </section>
        ))}
      </main>
    </PublicPage>
  );
}
