"use client";

import Image from "next/image";
import { Recycle } from "lucide-react";
import { useState } from "react";
import s from "./home.module.css";

export function CategoryImage({
  src,
  name,
}: {
  src?: string | undefined;
  name: string;
}) {
  const [failed, setFailed] = useState<string>();
  const valid = src && URL.canParse(src) && /^https?:\/\//i.test(src);
  return (
    <div className={s.photo}>
      {valid && failed !== src ? (
        <Image
          src={src}
          width={600}
          height={360}
          alt={name}
          unoptimized
          onError={() => setFailed(src)}
        />
      ) : (
        <Recycle size={56} aria-hidden strokeWidth={1.4} />
      )}
    </div>
  );
}
