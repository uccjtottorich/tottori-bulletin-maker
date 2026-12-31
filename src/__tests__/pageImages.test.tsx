import { useState } from 'react'
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Page2Editor } from '../components/editor/Page2Editor'
import { Page3Editor } from '../components/editor/Page3Editor'
import { A5PageFrame } from '../components/preview/A5PageFrame'
import { Page2Preview } from '../components/preview/Page2Preview'
import { PreviewPane } from '../components/preview/PreviewPane'
import { PrintSheets } from '../components/preview/PrintSheets'
import { CarryOverModal } from '../components/CarryOverModal'
import { App } from '../App'
import { createFactorySamplePreset } from '../data/samplePreset'
import type { BulletinDocument, PageImageItem } from '../types/bulletin'
import { carryOverToNextWeek, getCarryOverSummary } from '../utils/carryOver'
import { getFontOption } from '../utils/fonts'
import {
  clampPageImageCoord,
  compressPageImageFileToDataUrl,
  createPageImageItem,
  normalizePageImages,
} from '../utils/pageImages'
import {
  loadDraftFromSessionStorage,
  mergeWithPreset,
  parseBulletinJson,
  saveDraftToSessionStorage,
  serializeBulletinJson,
} from '../utils/storage'
import {
  readWorkspaceJsonFile,
  writeWorkspaceJsonFile,
  type WorkspaceDirectoryHandle,
  type WorkspaceFileHandle,
} from '../utils/workspaceFolder'

const SAMPLE_PNG_DATA_URL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
const SAMPLE_JPEG_DATA_URL = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='

function mockCanvasAndImage({
  width = 2400,
  height = 1200,
  toDataUrlImpl,
}: {
  width?: number
  height?: number
  toDataUrlImpl?: (mime?: string, quality?: number) => string
}) {
  const drawImage = vi.fn()
  const canvasDims: Array<{ width: number; height: number }> = []
  const toDataUrlCalls: Array<{ mime?: string; quality?: number }> = []

  const origCreateElement = document.createElement.bind(document)
  vi.spyOn(document, 'createElement').mockImplementation(((
    tagName: string,
    options?: ElementCreationOptions,
  ) => {
    const el = origCreateElement(tagName, options)
    if (tagName.toLowerCase() === 'canvas') {
      const canvas = el as HTMLCanvasElement
      let w = 0
      let h = 0
      Object.defineProperty(canvas, 'width', {
        get: () => w,
        set: (v: number) => {
          w = v
          canvasDims.push({ width: w, height: h })
        },
        configurable: true,
      })
      Object.defineProperty(canvas, 'height', {
        get: () => h,
        set: (v: number) => {
          h = v
          if (canvasDims.length > 0) {
            canvasDims[canvasDims.length - 1].height = h
          }
        },
        configurable: true,
      })
      vi.spyOn(canvas, 'getContext').mockReturnValue({
        drawImage,
      } as unknown as CanvasRenderingContext2D)
      vi.spyOn(canvas, 'toDataURL').mockImplementation(
        (mime?: string, quality?: number) => {
          toDataUrlCalls.push({ mime, quality })
          if (toDataUrlImpl) return toDataUrlImpl(mime, quality)
          return mime === 'image/png'
            ? SAMPLE_PNG_DATA_URL
            : `${`data:${mime ?? 'image/jpeg'};base64,compressed`}`
        },
      )
    }
    return el
  }) as typeof document.createElement)

  const OriginalImage = globalThis.Image
  class MockImage {
    naturalWidth = width
    naturalHeight = height
    width = width
    height = height
    onload: (() => void) | null = null
    onerror: (() => void) | null = null
    set src(_value: string) {
      queueMicrotask(() => {
        this.onload?.()
      })
    }
  }
  vi.stubGlobal('Image', MockImage)

  return {
    drawImage,
    canvasDims,
    toDataUrlCalls,
    restoreImage: () => vi.stubGlobal('Image', OriginalImage),
  }
}

function createMockWorkspace(initialFiles: Record<string, string> = {}) {
  const diskFiles = new Map<string, string>(Object.entries(initialFiles))

  const makeFileHandle = (
    name: string,
    fullPath: string,
  ): WorkspaceFileHandle => ({
    kind: 'file',
    name,
    async getFile() {
      const content = diskFiles.get(fullPath) ?? ''
      const file = new File([content], name, { type: 'application/json' })
      if (typeof file.text !== 'function') {
        Object.defineProperty(file, 'text', { value: async () => content })
      }
      return file
    },
    async createWritable() {
      return {
        async write(data: string | Blob | ArrayBuffer) {
          if (typeof data === 'string') diskFiles.set(fullPath, data)
        },
        async close() {},
      }
    },
  })

  const makeDirHandle = (
    dirName: string,
    prefix: string,
  ): WorkspaceDirectoryHandle => ({
    kind: 'directory',
    name: dirName,
    async queryPermission() {
      return 'granted'
    },
    async requestPermission() {
      return 'granted'
    },
    async *values() {
      const seen = new Set<string>()
      for (const fullPath of diskFiles.keys()) {
        if (prefix && !fullPath.startsWith(`${prefix}/`)) continue
        const rel = prefix ? fullPath.slice(prefix.length + 1) : fullPath
        const parts = rel.split('/')
        if (parts.length === 1) {
          yield makeFileHandle(parts[0], fullPath)
        } else if (!seen.has(parts[0])) {
          seen.add(parts[0])
          yield makeDirHandle(
            parts[0],
            prefix ? `${prefix}/${parts[0]}` : parts[0],
          )
        }
      }
    },
    async getDirectoryHandle(subName: string, opts?: { create?: boolean }) {
      const subPrefix = prefix ? `${prefix}/${subName}` : subName
      const exists = Array.from(diskFiles.keys()).some((k) =>
        k.startsWith(`${subPrefix}/`),
      )
      if (exists || opts?.create) return makeDirHandle(subName, subPrefix)
      throw new Error(`Directory not found: ${subName}`)
    },
    async getFileHandle(fileName: string, opts?: { create?: boolean }) {
      const fullPath = prefix ? `${prefix}/${fileName}` : fileName
      if (diskFiles.has(fullPath) || opts?.create) {
        return makeFileHandle(fileName, fullPath)
      }
      throw new Error(`File not found: ${fileName}`)
    },
  })

  return { rootHandle: makeDirHandle('mock-ws', ''), diskFiles }
}

describe('2面・3面 余白用フリー配置画像機能', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
    sessionStorage.clear()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('normalizePageImages / clampPageImageCoord が不正データ・未定義・範囲外値を安全に正規化する', () => {
    expect(normalizePageImages(undefined)).toEqual([])
    expect(normalizePageImages(null)).toEqual([])
    expect(normalizePageImages('invalid')).toEqual([])
    expect(clampPageImageCoord(-20)).toBe(0)
    expect(clampPageImageCoord(140)).toBe(100)
    expect(clampPageImageCoord(33.36)).toBe(33.4)

    const normalized = normalizePageImages([
      null,
      { id: 'bad-url', dataUrl: 'https://example.com/x.png', x: 10, y: 20, width: 30, opacity: 80, behindText: false },
      {
        id: 'ok-1',
        dataUrl: SAMPLE_PNG_DATA_URL,
        name: '  QR.png  ',
        x: -10,
        y: 120,
        width: 5,
        opacity: 150,
        behindText: 1,
      },
      {
        id: '',
        dataUrl: SAMPLE_JPEG_DATA_URL,
        x: Number.NaN,
        y: 50,
        width: 200,
        opacity: 0,
      },
    ])

    expect(normalized).toEqual([
      {
        id: 'ok-1',
        dataUrl: SAMPLE_PNG_DATA_URL,
        name: 'QR.png',
        x: 0,
        y: 100,
        width: 10,
        opacity: 100,
        behindText: true,
      },
      {
        id: 'img-3',
        dataUrl: SAMPLE_JPEG_DATA_URL,
        x: 15,
        y: 50,
        width: 100,
        opacity: 10,
        behindText: false,
      },
    ])
  })

  it('compressPageImageFileToDataUrl が長辺1200px制限・PNG透過維持・JPEG/WebP品質0.8・非対応形式拒否を行う', async () => {
    const mocks = mockCanvasAndImage({ width: 2400, height: 1200 })

    // 1. 非対応形式を拒否
    const gifFile = new File(['gif'], 'anim.gif', { type: 'image/gif' })
    await expect(compressPageImageFileToDataUrl(gifFile)).rejects.toThrow(
      'PNG / JPG / WebP',
    )

    // 2. PNG は 2400x1200 -> 1200x600 に縮小しつつ image/png のまま出力
    const pngFile = new File(['png-bytes'], 'illust.png', { type: 'image/png' })
    const pngOut = await compressPageImageFileToDataUrl(pngFile)
    expect(pngOut).toBe(SAMPLE_PNG_DATA_URL)
    expect(mocks.canvasDims[0]).toEqual({ width: 1200, height: 600 })
    expect(mocks.toDataUrlCalls[0]).toEqual({ mime: 'image/png', quality: undefined })

    // 3. JPEG は quality=0.8 で圧縮
    const jpgFile = new File(['jpg-bytes'], 'photo.jpg', { type: 'image/jpeg' })
    const jpgOut = await compressPageImageFileToDataUrl(jpgFile)
    expect(jpgOut.startsWith('data:image/jpeg;base64,')).toBe(true)
    expect(mocks.toDataUrlCalls[1]).toEqual({ mime: 'image/jpeg', quality: 0.8 })

    // 4. WebP は quality=0.8 で圧縮
    const webpFile = new File(['webp-bytes'], 'qr.webp', { type: 'image/webp' })
    const webpOut = await compressPageImageFileToDataUrl(webpFile)
    expect(webpOut.startsWith('data:image/webp;base64,')).toBe(true)
    expect(mocks.toDataUrlCalls[2]).toEqual({ mime: 'image/webp', quality: 0.8 })

    // 5. リサイズ不要かつ再エンコードが大きい場合は元 data URL を維持
    mocks.restoreImage()
    vi.restoreAllMocks()
    const smallMocks = mockCanvasAndImage({
      width: 400,
      height: 300,
      toDataUrlImpl: () => `data:image/png;base64,${'A'.repeat(2000)}`,
    })
    const tinyPng = new File(['x'], 'tiny.png', { type: 'image/png' })
    const tinyOut = await compressPageImageFileToDataUrl(tinyPng)
    expect(tinyOut.length).toBeLessThan(100)
    expect(smallMocks.canvasDims[0]).toEqual({ width: 400, height: 300 })
  })

  it('2面・3面それぞれで複数画像の追加・位置/サイズ/不透明度スライダー・背面切替・削除とドラッグ連動ができる', async () => {
    mockCanvasAndImage({ width: 800, height: 600 })

    function Harness() {
      const [doc, setDoc] = useState<BulletinDocument>(() =>
        createFactorySamplePreset(),
      )
      const [activePage, setActivePage] = useState<'page2' | 'page3'>('page2')
      const [selected, setSelected] = useState<{
        page: 'page2' | 'page3'
        id: string
      } | null>(null)

      return (
        <div>
          <button type="button" onClick={() => setActivePage('page2')}>
            to-p2
          </button>
          <button type="button" onClick={() => setActivePage('page3')}>
            to-p3
          </button>
          <div data-testid="editor-p2">
            <Page2Editor
              doc={doc}
              onUpdateDoc={setDoc}
              onChangeDensity={(next) =>
                setDoc((prev) => ({
                  ...prev,
                  density: { ...prev.density, page2: next },
                }))
              }
              selectedImageId={selected?.page === 'page2' ? selected.id : null}
              onSelectImage={(id) =>
                setSelected(id ? { page: 'page2', id } : null)
              }
            />
          </div>
          <div data-testid="editor-p3">
            <Page3Editor
              doc={doc}
              onUpdateDoc={setDoc}
              onChangeDensity={(next) =>
                setDoc((prev) => ({
                  ...prev,
                  density: { ...prev.density, page3: next },
                }))
              }
              onJumpToPage2Notices={() => {}}
              selectedImageId={selected?.page === 'page3' ? selected.id : null}
              onSelectImage={(id) =>
                setSelected(id ? { page: 'page3', id } : null)
              }
            />
          </div>
          <PreviewPane
            doc={doc}
            activePage={activePage}
            previewMode="single"
            tabScrollSeq={0}
            onPreviewModeChange={() => {}}
            onSelectPage={() => {}}
            onSelectSection={() => {}}
            measurements={{}}
            onRegisterRefs={() => {}}
            onMeasure={() => {}}
            onAutoFit={() => {}}
            selectedPageImage={selected}
            onSelectPageImage={setSelected}
            onMovePageImage={(page, id, pos) =>
              setDoc((prev) => ({
                ...prev,
                [page]: {
                  ...prev[page],
                  pageImages: prev[page].pageImages.map((img) =>
                    img.id === id ? { ...img, x: pos.x, y: pos.y } : img,
                  ),
                },
              }))
            }
          />
        </div>
      )
    }

    const view = render(<Harness />)
    const p2Editor = within(view.getByTestId('editor-p2'))
    const p3Editor = within(view.getByTestId('editor-p3'))

    // 2面・3面それぞれで「挿入画像（フリー配置）」セクションを開く
    fireEvent.click(p2Editor.getByRole('button', { name: /セクション切替：/ }))
    fireEvent.click(p2Editor.getByRole('button', { name: '挿入画像（フリー配置）' }))
    fireEvent.click(p3Editor.getByRole('button', { name: /セクション切替：/ }))
    fireEvent.click(p3Editor.getByRole('button', { name: '挿入画像（フリー配置）' }))

    // 2面に2枚追加
    const p2FileInput = p2Editor.getByLabelText(
      '2面の挿入画像ファイルを選択',
    ) as HTMLInputElement
    expect(p2FileInput.accept).toBe('image/png,image/jpeg,image/webp')

    await act(async () => {
      fireEvent.change(p2FileInput, {
        target: {
          files: [
            new File(['a'], 'flower.png', { type: 'image/png' }),
            new File(['b'], 'qr.webp', { type: 'image/webp' }),
          ],
        },
      })
    })

    await waitFor(() => {
      expect(p2Editor.getByText('flower.png')).toBeTruthy()
      expect(p2Editor.getByText('qr.webp')).toBeTruthy()
    })

    // 2面 1枚目のスライダー操作・背面切替
    const p2SliderX = p2Editor.getByLabelText('画像 #1 位置 X（%）') as HTMLInputElement
    const p2SliderY = p2Editor.getByLabelText('画像 #1 位置 Y（%）') as HTMLInputElement
    const p2SliderW = p2Editor.getByLabelText('画像 #1 幅・サイズ（%）') as HTMLInputElement
    const p2SliderO = p2Editor.getByLabelText('画像 #1 不透明度（%）') as HTMLInputElement

    fireEvent.change(p2SliderX, { target: { value: '20' } })
    fireEvent.change(p2SliderY, { target: { value: '50' } })
    fireEvent.change(p2SliderW, { target: { value: '45' } })
    fireEvent.change(p2SliderO, { target: { value: '60' } })

    const p2Card1 = p2Editor
      .getByText('flower.png')
      .closest('[data-page-image-card]') as HTMLElement
    const behindToggle = within(p2Card1).getByRole('checkbox', {
      name: 'テキストの背面',
    })
    fireEvent.click(behindToggle)

    const p2ImageId = p2Card1.getAttribute('data-page-image-card')!
    const previewPage2 = view.container.querySelector('.a5-page[data-page="page2"]')!
    const previewImgWrap = previewPage2.querySelector(
      `[data-page-image-id="${p2ImageId}"]`,
    ) as HTMLElement
    expect(previewImgWrap.style.left).toBe('20%')
    expect(previewImgWrap.style.top).toBe('50%')
    expect(previewImgWrap.style.width).toBe('45%')
    expect(previewImgWrap.getAttribute('data-page-image-layer')).toBe('behind')
    expect((previewImgWrap.querySelector('img') as HTMLImageElement).style.opacity).toBe('0.6')

    // ドラッグ＆ドロップで X / Y がリアルタイムに左スライダーと連動すること
    vi.spyOn(previewPage2, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      width: 400,
      height: 600,
      right: 400,
      bottom: 600,
      toJSON: () => {},
    })

    const createPointerLikeEvent = (
      type: string,
      opts: { clientX: number; clientY: number; pointerId: number },
    ) => {
      const ev = new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        button: 0,
        clientX: opts.clientX,
        clientY: opts.clientY,
      })
      Object.defineProperty(ev, 'pointerId', { value: opts.pointerId })
      Object.defineProperty(ev, 'pointerType', { value: 'mouse' })
      return ev
    }

    fireEvent(
      previewImgWrap,
      createPointerLikeEvent('pointerdown', {
        pointerId: 1,
        clientX: 80,
        clientY: 300,
      }),
    )
    fireEvent(
      window,
      createPointerLikeEvent('pointermove', {
        pointerId: 1,
        clientX: 160, // +80 / 400 = +20% -> 40%
        clientY: 420, // +120 / 600 = +20% -> 70%
      }),
    )
    fireEvent(
      window,
      createPointerLikeEvent('pointerup', {
        pointerId: 1,
        clientX: 160,
        clientY: 420,
      }),
    )

    expect(p2SliderX.value).toBe('40')
    expect(p2SliderY.value).toBe('70')
    expect(previewImgWrap.style.left).toBe('40%')
    expect(previewImgWrap.style.top).toBe('70%')

    // 選択中の背面画像には操作用ハンドルが表示される
    expect(
      previewPage2.querySelector(`[data-page-image-handle="${p2ImageId}"]`),
    ).not.toBeNull()

    // 削除
    fireEvent.click(p2Editor.getByRole('button', { name: 'qr.webpを削除' }))
    expect(p2Editor.queryByText('qr.webp')).toBeNull()
    expect(p2Editor.getByText('flower.png')).toBeTruthy()

    // 3面にも追加可能
    fireEvent.click(view.getByRole('button', { name: 'to-p3' }))
    const p3FileInput = p3Editor.getByLabelText(
      '3面の挿入画像ファイルを選択',
    ) as HTMLInputElement
    await act(async () => {
      fireEvent.change(p3FileInput, {
        target: {
          files: [new File(['c'], 'event.jpg', { type: 'image/jpeg' })],
        },
      })
    })
    await waitFor(() => {
      expect(p3Editor.getByText('event.jpg')).toBeTruthy()
    })
    const previewPage3 = view.container.querySelector('.a5-page[data-page="page3"]')!
    expect(previewPage3.querySelectorAll('[data-page-image-id]')).toHaveLength(1)
  })

  it('A5PageFrame で画像レイヤーが contentFlow の外側に配置され、PrintSheets では枠線や操作UIが出力されない', () => {
    const doc = createFactorySamplePreset()
    const behindImg: PageImageItem = {
      ...createPageImageItem(SAMPLE_PNG_DATA_URL, 'watermark.png', 0),
      id: 'img-behind',
      x: 10,
      y: 60,
      width: 50,
      opacity: 35,
      behindText: true,
    }
    const frontImg: PageImageItem = {
      ...createPageImageItem(SAMPLE_JPEG_DATA_URL, 'qr.jpg', 1),
      id: 'img-front',
      x: 70,
      y: 75,
      width: 22,
      opacity: 100,
      behindText: false,
    }
    doc.page2.pageImages = [behindImg, frontImg]
    doc.page3.pageImages = [frontImg]

    const fontOption = getFontOption(doc.fontFamily)
    const registeredRefs: { contentFlowEl?: HTMLDivElement } = {}
    const screenView = render(
      <A5PageFrame
        pageKey="page2"
        density={doc.density.page2}
        fontOption={fontOption}
        pageImages={doc.page2.pageImages}
        selectedImageId="img-behind"
        onRegisterRefs={(_, refs) => {
          registeredRefs.contentFlowEl = refs?.contentFlowEl
        }}
      >
        <Page2Preview doc={doc} />
      </A5PageFrame>,
    )

    // 画像は contentFlow の外側にあり、テキスト計測や段組へ一切干渉しない
    expect(
      registeredRefs.contentFlowEl?.querySelector('[data-page-image-id]'),
    ).toBeNull()
    expect(
      screenView.container.querySelectorAll('[data-page-image-id]'),
    ).toHaveLength(2)
    expect(
      screenView.container.querySelector('[data-page-image-handle="img-behind"]'),
    ).not.toBeNull()

    // 印刷出力（PrintSheets）には枠線・操作ハンドル・interactiveクラスが出ない
    const printView = render(<PrintSheets doc={doc} />)
    const printPage2 = printView.container.querySelector(
      '.print-only .a5-page[data-page="page2"]',
    )!
    const printPage3 = printView.container.querySelector(
      '.print-only .a5-page[data-page="page3"]',
    )!

    expect(printPage2.querySelectorAll('[data-page-image-id]')).toHaveLength(2)
    expect(printPage3.querySelectorAll('[data-page-image-id]')).toHaveLength(1)
    expect(printView.container.querySelector('.page-image-interactive')).toBeNull()
    expect(printView.container.querySelector('.page-image-selected')).toBeNull()
    expect(printView.container.querySelector('.page-image-selection-handle')).toBeNull()

    const printBehind = printPage2.querySelector(
      '[data-page-image-id="img-behind"]',
    ) as HTMLElement
    expect(printBehind.style.left).toBe('10%')
    expect(printBehind.style.top).toBe('60%')
    expect(printBehind.style.width).toBe('50%')
    expect(printBehind.style.zIndex).toBe('1')
    expect((printBehind.querySelector('img') as HTMLImageElement).style.opacity).toBe('0.35')

    const printFront = printPage2.querySelector(
      '[data-page-image-id="img-front"]',
    ) as HTMLElement
    expect(printFront.style.zIndex).toBe('10')
  })

  it('旧JSON互換・保存/復元（sessionStorage・作業フォルダ）・次週へ繰越クリアが正しく動作する', async () => {
    // 1. pageImages が存在しない過去JSONをエラーなく空配列として読み込める
    const legacyDoc = mergeWithPreset({
      issueNumber: 12,
      date: '2026-10-04',
      page2: { reports: '過去報告' },
      page3: { meetingReports: [] },
    })
    expect(legacyDoc.page2.pageImages).toEqual([])
    expect(legacyDoc.page3.pageImages).toEqual([])

    // 2. 画像付きデータの JSON / sessionStorage / 作業フォルダ保存と復元
    const doc = createFactorySamplePreset()
    const sampleImg: PageImageItem = {
      id: 'saved-1',
      dataUrl: SAMPLE_PNG_DATA_URL,
      name: 'banner.png',
      x: 25,
      y: 68,
      width: 40,
      opacity: 85,
      behindText: true,
    }
    doc.page2.pageImages = [sampleImg]
    doc.page3.pageImages = [{ ...sampleImg, id: 'saved-2', behindText: false }]

    const reparsed = parseBulletinJson(serializeBulletinJson(doc))
    expect(reparsed.page2.pageImages).toEqual([sampleImg])
    expect(reparsed.page3.pageImages).toEqual([
      { ...sampleImg, id: 'saved-2', behindText: false },
    ])

    saveDraftToSessionStorage(doc)
    const fromSession = loadDraftFromSessionStorage()
    expect(fromSession.page2.pageImages).toEqual([sampleImg])
    expect(fromSession.page3.pageImages).toEqual([
      { ...sampleImg, id: 'saved-2', behindText: false },
    ])

    const mockWs = createMockWorkspace()
    await writeWorkspaceJsonFile(
      mockWs.rootHandle,
      '主日週報_2026-12-06.json',
      doc,
    )
    const savedFileHandle = await (
      await (
        await mockWs.rootHandle.getDirectoryHandle('json')
      ).getDirectoryHandle('2026年度')
    ).getFileHandle('主日週報_2026-12-06.json')
    const fromWorkspace = await readWorkspaceJsonFile(savedFileHandle)
    expect(fromWorkspace.page2.pageImages).toEqual([sampleImg])
    expect(fromWorkspace.page3.pageImages).toEqual([
      { ...sampleImg, id: 'saved-2', behindText: false },
    ])

    // 3. 次週へ繰越時はクリアされ、元データには残る
    const summary = getCarryOverSummary(doc)
    expect(summary.clearedPageImagesCount).toBe(2)

    const modalView = render(
      <CarryOverModal doc={doc} onCancel={() => {}} onConfirm={() => {}} />,
    )
    expect(modalView.container.textContent).toContain('挿入画像（フリー配置）：2枚')

    const carried = carryOverToNextWeek(doc)
    expect(carried.page2.pageImages).toEqual([])
    expect(carried.page3.pageImages).toEqual([])
    expect(doc.page2.pageImages).toEqual([sampleImg])
    expect(doc.page3.pageImages).toHaveLength(1)
  })

  it('外側スクロールロック・file input非逸脱・画像レイヤー境界クリッピング・scrollIntoView非呼出を維持する', async () => {
    const fsPromises = (await import(/* @vite-ignore */ `node:${'fs/promises'}`)) as {
      readFile: (path: string, encoding: 'utf8') => Promise<string>
    }
    const indexCss = await fsPromises.readFile('src/index.css', 'utf8')

    // @media screen で html/body/#root をロックし、@media print で visible/auto に戻す
    const screenIdx = indexCss.indexOf('@media screen {')
    const printIdx = indexCss.indexOf('@media print {')
    expect(printIdx).toBeGreaterThan(-1)
    expect(screenIdx).toBeGreaterThan(printIdx)
    const printBlock = indexCss.slice(printIdx, screenIdx)
    const screenBlock = indexCss.slice(screenIdx)

    expect(printBlock).toMatch(/html,\s*body,\s*#root\s*\{[^}]*height:\s*auto\s*!important/s)
    expect(printBlock).toMatch(/html,\s*body,\s*#root\s*\{[^}]*overflow:\s*visible\s*!important/s)
    expect(screenBlock).toMatch(/html,\s*body,\s*#root\s*\{[^}]*overflow:\s*hidden;\s*overflow:\s*clip;/s)
    expect(indexCss).toMatch(/\.page-image-layer-bounds\s*\{[^}]*inset:\s*0;[^}]*overflow:\s*hidden;\s*overflow:\s*clip;/s)

    // 画像付きで A5PageFrame / PrintSheets に .page-image-layer-bounds 境界ラッパーがある
    const doc = createFactorySamplePreset()
    const img: PageImageItem = {
      id: 'bounds-1',
      dataUrl: SAMPLE_PNG_DATA_URL,
      name: 'clip.png',
      x: 85,
      y: 85,
      width: 40,
      opacity: 90,
      behindText: false,
    }
    doc.page2.pageImages = [img]
    doc.page3.pageImages = [{ ...img, id: 'bounds-2', behindText: true }]

    const fontOption = getFontOption(doc.fontFamily)
    const frameView = render(
      <A5PageFrame
        pageKey="page2"
        density={doc.density.page2}
        fontOption={fontOption}
        pageImages={doc.page2.pageImages}
      >
        <Page2Preview doc={doc} />
      </A5PageFrame>,
    )
    const screenBounds = frameView.container.querySelector('.page-image-layer-bounds')
    expect(screenBounds).not.toBeNull()
    expect(screenBounds!.querySelector('[data-page-image-id="bounds-1"]')).not.toBeNull()

    const printView = render(<PrintSheets doc={doc} />)
    const printPage2Bounds = printView.container.querySelector(
      '.print-only .a5-page[data-page="page2"] .page-image-layer-bounds',
    )
    const printPage3Bounds = printView.container.querySelector(
      '.print-only .a5-page[data-page="page3"] .page-image-layer-bounds',
    )
    expect(printPage2Bounds?.querySelector('[data-page-image-id="bounds-1"]')).not.toBeNull()
    expect(printPage3Bounds?.querySelector('[data-page-image-id="bounds-2"]')).not.toBeNull()

    cleanup()

    // App のシェル構造と2・3面のファイル入力クラス、scrollIntoView 非呼出を検証
    const scrollIntoViewSpy = vi.spyOn(Element.prototype, 'scrollIntoView')
    const appView = render(<App />)
    const themeRoot = appView.container.querySelector('.editor-theme-root') as HTMLElement
    const editorPages = appView.container.querySelector('.editor-pages') as HTMLElement
    expect(themeRoot.classList.contains('relative')).toBe(true)
    expect(themeRoot.classList.contains('overflow-hidden')).toBe(true)
    expect(editorPages.classList.contains('overflow-hidden')).toBe(true)

    const p2Input = appView.getByLabelText('2面の挿入画像ファイルを選択')
    const p3Input = appView.getByLabelText('3面の挿入画像ファイルを選択')
    expect(p2Input.classList.contains('hidden')).toBe(true)
    expect(p2Input.classList.contains('sr-only')).toBe(false)
    expect(p3Input.classList.contains('hidden')).toBe(true)
    expect(p3Input.classList.contains('sr-only')).toBe(false)

    // 2面へ切替 -> 「すべて表示」 -> メニューからセクション選択しても外側 scrollIntoView は呼ばれない
    const pageTabs = within(
      appView.getByRole('navigation', { name: '編集ページ切替' }),
    ).getAllByRole('button')
    fireEvent.click(pageTabs[1])

    const visiblePage = Array.from(
      appView.container.querySelectorAll('.desk-panel > div > div'),
    ).find((el) => !(el as HTMLElement).hidden) as HTMLElement
    fireEvent.click(within(visiblePage).getByRole('button', { name: 'すべて表示' }))
    fireEvent.click(
      within(visiblePage).getByRole('button', { name: /セクション切替：/ }),
    )
    fireEvent.click(
      within(visiblePage).getByRole('button', { name: '挿入画像（フリー配置）' }),
    )

    await new Promise((resolve) => window.requestAnimationFrame(() => resolve(null)))
    expect(scrollIntoViewSpy).not.toHaveBeenCalled()
  })
})
