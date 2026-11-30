/**
 * Renders aligned Hebrew/English segments. Segment HTML is sanitised
 * server-side (allow-list of inline formatting tags only).
 */
export default function TextView({ segments, mode = 'both', showNumbers = true }) {
  if (!segments?.length) return null;

  if (mode === 'side') {
    return (
      <div className="text-view text-side">
        {segments.map(s => (
          <div className="seg-row" key={s.n}>
            <div className="seg-en">
              {showNumbers && <span className="seg-num">{s.n}</span>}
              <span dangerouslySetInnerHTML={{ __html: s.en || '<em class="muted">No translation available</em>' }} />
            </div>
            <div className="seg-he he" dir="rtl" lang="he" dangerouslySetInnerHTML={{ __html: s.he }} />
          </div>
        ))}
      </div>
    );
  }

  if (mode === 'both') {
    return (
      <div className="text-view text-interleaved">
        {segments.map(s => (
          <div className="seg-block" key={s.n}>
            {s.he && <p className="seg-he he" dir="rtl" lang="he" dangerouslySetInnerHTML={{ __html: s.he }} />}
            {s.en && (
              <p className="seg-en">
                {showNumbers && <span className="seg-num">{s.n}</span>}
                <span dangerouslySetInnerHTML={{ __html: s.en }} />
              </p>
            )}
          </div>
        ))}
      </div>
    );
  }

  const isHe = mode === 'hebrew';
  return (
    <div className={`text-view text-single ${isHe ? 'he' : ''}`} dir={isHe ? 'rtl' : 'ltr'} lang={isHe ? 'he' : 'en'}>
      {segments.map(s => {
        const html = isHe ? s.he : s.en;
        if (!html) return null;
        return (
          <p key={s.n} className={isHe ? 'seg-he' : 'seg-en'}>
            {showNumbers && <span className="seg-num">{s.n}</span>}
            <span dangerouslySetInnerHTML={{ __html: html }} />
          </p>
        );
      })}
    </div>
  );
}

export const DISPLAY_MODES = [
  { id: 'both', label: 'Both', title: 'Hebrew above English' },
  { id: 'side', label: 'Side by side', title: 'Hebrew and English in columns' },
  { id: 'hebrew', label: 'עברית', title: 'Hebrew only' },
  { id: 'english', label: 'English', title: 'English only' },
];
