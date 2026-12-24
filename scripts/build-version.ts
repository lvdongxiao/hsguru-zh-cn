import { execFileSync } from 'node:child_process';

const developmentVersion = '0.0.0';
const releasePattern = /^v\d{2}\.[1-3]\.(?:0|[1-9]\d*)$/;

function cleanHeadTags(): string[] {
  const git = (...args: string[]) =>
    execFileSync('git', args, { encoding: 'utf8', stdio: 'pipe' }).trim();

  const tags = git('tag', '--points-at', 'HEAD', '--sort=-version:refname');
  if (!tags || git('status', '--porcelain', '--untracked-files=normal')) {
    return [];
  }
  return tags.split('\n');
}

interface BuildMode {
  releaseTag?: string;
  ci?: boolean;
  watch?: boolean;
}

export function resolveBuildVersion(
  { releaseTag, ci, watch }: BuildMode,
  readTags = cleanHeadTags,
): string {
  if (watch) return developmentVersion;

  if (releaseTag !== undefined) {
    if (!releasePattern.test(releaseTag)) {
      throw new Error(`无效的发布标签「${releaseTag}」，应使用 vYY.E.R 格式`);
    }
    if (!readTags().includes(releaseTag)) {
      throw new Error(`发布标签 ${releaseTag} 必须指向 HEAD，且工作区必须干净`);
    }
    return releaseTag.slice(1);
  }

  if (ci) return developmentVersion;
  try {
    const tag = readTags().find((name) => releasePattern.test(name));
    return tag?.slice(1) ?? developmentVersion;
  } catch {
    // 从源码压缩包构建时可能没有 Git 或仓库信息。
    return developmentVersion;
  }
}
