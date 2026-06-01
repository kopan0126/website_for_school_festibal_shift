import Link from "next/link";
import { Page, SiteHeader } from "@/components/ui";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <Page>
        <div className="card text-center">
          <div className="mb-2 text-4xl">🔍</div>
          <h1 className="mb-2 text-[20px] font-bold">
            ページが見つかりません
          </h1>
          <p
            className="mb-5 text-[13px]"
            style={{ color: "var(--text-muted)" }}
          >
            URLが間違っているか、イベントが削除された可能性があります。
          </p>
          <Link href="/" className="btn btn-primary">
            トップへ戻る
          </Link>
        </div>
      </Page>
    </>
  );
}
