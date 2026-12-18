type Callback = { onSuccess: () => void; onFailure: (code: number, message: string) => void };
interface Manager {
  openLeaderboard(options: { leaderboardId: string; collection: 'public'; callback: Callback }): void;
  submitScores(options: { scores: { leaderboardId: string; score: number }[]; callback: Callback }): void;
}
type Host = { getLeaderboardManager?: () => Manager };

export function tapBoard(leaderboardId: string, host: () => Host | undefined) {
  function manager() {
    try { return host()?.getLeaderboardManager?.(); }
    catch { return undefined; }
  }
  let opening = false;
  return {
    open(local: (reason: string) => void) {
      if (opening) return;
      if (!host()) return local('请在 TapTap 小游戏中查看公开排行');
      if (!leaderboardId) return local('TapTap 排行榜尚未配置');
      const api = manager();
      if (!api?.openLeaderboard) return local('当前版本不支持 TapTap 排行榜');
      opening = true;
      const timer = setTimeout(() => done('TapTap 排行榜响应超时'), 10000);
      let settled = false;
      function done(reason?: string) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        opening = false;
        if (reason) local(reason);
      }
      try {
        api.openLeaderboard({leaderboardId, collection:'public', callback:{
          onSuccess: () => done(),
          onFailure: code => done('TapTap 排行榜暂不可用（' + code + '）'),
        }});
      } catch { done('TapTap 排行榜暂不可用'); }
    },
    submit(distance: number, failed: () => void) {
      const score = Math.floor(distance);
      if (!leaderboardId || !Number.isSafeInteger(score) || score <= 0 || !host()) return;
      const api = manager();
      if (!api?.submitScores) return failed();
      try {
        api.submitScores({scores:[{leaderboardId, score}], callback:{
          onSuccess: () => {}, onFailure: failed,
        }});
      } catch { failed(); }
    },
  };
}

export function gameBoard() {
  const id = document.querySelector<HTMLMetaElement>('meta[name="taptap-leaderboard-id"]')?.content.trim() ?? '';
  return tapBoard(id, () => (window as Window & { tap?: Host }).tap);
}
