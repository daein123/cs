import { defineConfig, type DefaultTheme } from 'vitepress'
import fs from 'node:fs'
import path from 'node:path'
import { CATEGORIES, ROOT, groupNotes, listNotes } from './categories.mjs'

const REPO = 'https://github.com/daein123/cs'

function sidebar(): DefaultTheme.SidebarItem[] {
  return CATEGORIES.map((c) => {
    if (c.children) {
      return {
        text: c.label,
        link: `/${c.dir}/`,
        collapsed: false,
        items: c.children
          .map((ch) => ({ text: ch.label, collapsed: true, items: listNotes(ch.dir) }))
          .filter((g) => g.items.length > 0),
      }
    }
    const { groups, rest } = groupNotes(c)
    const items = [
      ...groups.map((g) => ({ text: g.label, collapsed: false, items: g.notes })),
      ...rest,
    ]
    return { text: c.label, link: `/${c.dir}/`, collapsed: false, items }
  }).filter((g) => g.items.length > 0) // 빈 분야는 사이드바에서 숨김
}

export default defineConfig({
  lang: 'ko-KR',
  title: 'CS Study',
  description: '개발자 역량을 위한 CS 개념 정리',
  base: '/cs/', // 저장소 이름이 cs라서 daein123.github.io/cs/ 아래에 배포됩니다.
  cleanUrls: true,
  lastUpdated: true,

  // README.md를 각 폴더의 첫 페이지로 씁니다. GitHub와 사이트가 같은 파일을 봅니다.
  rewrites: {
    'README.md': 'index.md',
    'coding-test/README.md': 'coding-test/index.md',
    'android-base/README.md': 'android-base/index.md',
  },
  srcExclude: ['node_modules/**'],

  sitemap: { hostname: 'https://daein123.github.io/cs/' },
  head: [['meta', { name: 'theme-color', content: '#3c8772' }]],

  markdown: {
    // ```mermaid 코드블록을 <Mermaid> 컴포넌트로 바꿉니다. (theme/Mermaid.vue)
    config(md) {
      // GitHub식 폴더 링크(`./web`)를 사이트 폴더 목차(`./web/`)로 바꿉니다.
      md.core.ruler.push('dir-links', (state) => {
        const base = path.dirname(state.env.relativePath ?? '')
        for (const block of state.tokens) {
          for (const t of block.children ?? []) {
            const href = t.type === 'link_open' && t.attrGet('href')
            if (!href || /^[a-z]+:|^#|\/$|\.\w+$/i.test(href)) continue
            const target = path.join(ROOT, base, href.split('#')[0])
            if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
              t.attrSet('href', href.replace(/^([^#]*)/, '$1/'))
            }
          }
        }
      })

      // 인라인 코드 안의 {{ }}를 Vue가 템플릿 문법으로 해석하지 않게 합니다.
      // (예: Java 이중 중괄호 초기화 `new HashMap<>() {{ ... }}`)
      const inline = md.renderer.rules.code_inline!
      md.renderer.rules.code_inline = (tokens, idx, opts, env, self) =>
        inline(tokens, idx, opts, env, self).replace(/^<code/, '<code v-pre')

      const fence = md.renderer.rules.fence!
      md.renderer.rules.fence = (tokens, idx, opts, env, self) => {
        const t = tokens[idx]
        if (t.info.trim() === 'mermaid') {
          return `<Mermaid code="${encodeURIComponent(t.content)}" />`
        }
        return fence(tokens, idx, opts, env, self)
      }
    },
  },

  themeConfig: {
    nav: [
      { text: '홈', link: '/' },
      { text: '코딩테스트', link: '/coding-test/' },
    ],
    sidebar: sidebar(),
    outline: { level: [2, 3], label: '이 페이지 목차' },
    socialLinks: [{ icon: 'github', link: REPO }],
    editLink: { pattern: `${REPO}/edit/main/:path`, text: 'GitHub에서 이 페이지 수정' },
    lastUpdated: { text: '마지막 수정' },
    docFooter: { prev: '이전 글', next: '다음 글' },
    darkModeSwitchLabel: '테마',
    sidebarMenuLabel: '메뉴',
    returnToTopLabel: '맨 위로',
    search: {
      provider: 'local',
      options: {
        translations: {
          button: { buttonText: '검색', buttonAriaLabel: '검색' },
          modal: {
            noResultsText: '결과가 없습니다',
            resetButtonTitle: '검색어 지우기',
            footer: { selectText: '선택', navigateText: '이동', closeText: '닫기' },
          },
        },
      },
    },
  },
})
