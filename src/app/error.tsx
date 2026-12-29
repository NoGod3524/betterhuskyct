"use client";

export default function PageError({ reset, retry }: { reset: () => void; retry?: () => void }) {
  return (
    <section role="alert" className="bh-panel bh-error">
      <h1 className="bh-banner">BetterHuskyCT</h1>
      <div className="space-y-2 p-5">
        <p lang="en">This page couldn’t load. Try again or return home.</p>
        <p lang="zh-CN">页面加载失败。请重试或返回首页。</p>
        <div className="bh-actions pt-2">
          <button className="btn btn-primary" type="button" onClick={retry ?? reset}><span lang="en">Try again</span> / <span lang="zh-CN">重试</span></button>
          {/* A full navigation also recovers from a stale app bundle. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a className="btn btn-quiet" href="/"><span lang="en">Home</span> / <span lang="zh-CN">首页</span></a>
        </div>
      </div>
    </section>
  );
}
