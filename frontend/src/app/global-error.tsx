"use client";

import "./globals.css";
import PageError from "./error";

export default function GlobalError({ retry }: { retry: () => void }) {
  return <html lang="en"><body><title>ECOBIN | Server error</title><PageError retry={retry} /></body></html>;
}
