// 사이트 사이드바와 분야별 목차 페이지가 함께 쓰는 단일 정의.
// 새 분야 폴더를 만들면 여기에 한 줄 추가합니다.
import fs from 'node:fs'
import path from 'node:path'

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')

export const CATEGORIES = [
  { dir: 'web', label: '웹' },
  { dir: 'network', label: '네트워크' },
  { dir: 'os', label: '운영체제' },
  { dir: 'database', label: '데이터베이스' },
  { dir: 'data-structure', label: '자료구조' },
  { dir: 'algorithm', label: '알고리즘' },
  { dir: 'security', label: '보안' },
  { dir: 'software-engineering', label: '소프트웨어 설계' },
  { dir: 'framework', label: '프레임워크' },
  {
    dir: 'language',
    label: '언어',
    // 폴더는 그대로 두고 파일명 접두어로 묶습니다. (URL이 바뀌지 않게)
    groups: [
      { prefix: 'java-', label: 'Java' },
      { prefix: 'js-', label: 'JS' },
    ],
  },
  {
    dir: 'android-base',
    label: '운동일지 앱 (Android_Base)',
    children: [
      { dir: 'android-base/troubleshooting', label: '트러블슈팅' },
      { dir: 'android-base/learned', label: '배운 내용' },
    ],
  },
  {
    dir: 'coding-test',
    label: '코딩테스트',
    children: [
      { dir: 'coding-test/baekjoon', label: '백준' },
      { dir: 'coding-test/programmers', label: '프로그래머스' },
      { dir: 'coding-test/leetcode', label: 'LeetCode' },
    ],
  },
]

// index.md / README.md 는 목차 페이지이므로 노트 목록에서 뺍니다.
const isNote = (f) => f.endsWith('.md') && !/^(index|README)\.md$/i.test(f)

// frontmatter의 title, 없으면 첫 번째 H1, 그것도 없으면 파일명.
export function readTitle(file) {
  const src = fs.readFileSync(file, 'utf8')
  const fm = src.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  const t = fm?.[1].match(/^title:\s*(.+)$/m)?.[1].trim().replace(/^['"]|['"]$/g, '')
  if (t) return t
  const h1 = src.match(/^#\s+(.+)$/m)?.[1].trim()
  return h1 ?? path.basename(file, '.md')
}

export function listNotes(dir) {
  const abs = path.join(ROOT, dir)
  if (!fs.existsSync(abs)) return []
  return fs
    .readdirSync(abs)
    .filter(isNote)
    .sort()
    .map((f) => ({
      text: readTitle(path.join(abs, f)),
      link: `/${dir}/${f.replace(/\.md$/, '')}`,
    }))
}

// groups(파일명 접두어)가 있는 분야는 하위 그룹으로 나누고, 어느 그룹에도 안 맞는 노트는 rest로 둡니다.
export function groupNotes(c) {
  const notes = listNotes(c.dir)
  const name = (n) => n.link.split('/').pop()
  const groups = (c.groups ?? [])
    .map((g) => ({ label: g.label, notes: notes.filter((n) => name(n).startsWith(g.prefix)) }))
    .filter((g) => g.notes.length > 0)
  const grouped = new Set(groups.flatMap((g) => g.notes))
  return { groups, rest: notes.filter((n) => !grouped.has(n)) }
}
