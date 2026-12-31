import type { CSSProperties } from 'react'
import type { BulletinDocument } from '../../types/bulletin'
import { getFontOption } from '../../utils/fonts'
import { A5PageFrame } from './A5PageFrame'
import { Page1Preview } from './Page1Preview'
import { Page2Preview } from './Page2Preview'
import { Page3Preview } from './Page3Preview'
import { Page4Preview } from './Page4Preview'

interface PrintSheetsProps {
  doc: BulletinDocument
}

/**
 * Hidden on screen; rendered exclusively in @media print as two A4 landscape
 * sheets in duplex saddle-stitch imposition order: [4|1] and [2|3].
 */
export function PrintSheets({ doc }: PrintSheetsProps) {
  const fontOption = getFontOption(doc.fontFamily)

  const printStyle = {
    fontFamily: fontOption.cssFamily,
    '--bulletin-font-regular': fontOption.cssFamily,
    '--bulletin-font-bold': fontOption.cssBoldFamily,
  } as CSSProperties

  return (
    <div
      className="print-only"
      aria-hidden="true"
      style={printStyle}
    >
      {/* Sheet 1: Outer side [Page 4 | Page 1] */}
      <div className="print-sheet" style={{ fontFamily: fontOption.cssFamily }}>
        <A5PageFrame
          pageKey="page4"
          density={doc.density.page4}
          fontOption={fontOption}
          isPrint
        >
          <Page4Preview doc={doc} />
        </A5PageFrame>
        <A5PageFrame
          pageKey="page1"
          density={doc.density.page1}
          fontOption={fontOption}
          isPrint
        >
          <Page1Preview doc={doc} />
        </A5PageFrame>
      </div>

      {/* Sheet 2: Inner side [Page 2 | Page 3] */}
      <div className="print-sheet" style={{ fontFamily: fontOption.cssFamily }}>
        <A5PageFrame
          pageKey="page2"
          density={doc.density.page2}
          fontOption={fontOption}
          pageImages={doc.page2.pageImages}
          isPrint
        >
          <Page2Preview doc={doc} />
        </A5PageFrame>
        <A5PageFrame
          pageKey="page3"
          density={doc.density.page3}
          fontOption={fontOption}
          pageImages={doc.page3.pageImages}
          isPrint
        >
          <Page3Preview doc={doc} />
        </A5PageFrame>
      </div>
    </div>
  )
}
