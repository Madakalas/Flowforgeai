'use client';

import type { ResumeVersion, DesignSettings, SkillGroup } from '@/lib/store';
import { useEffect } from 'react';

// ─── constants ────────────────────────────────────────────────────────────────
const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
const LETTER_WIDTH_MM = 215.9;
const LETTER_HEIGHT_MM = 279.4;
const MM_TO_PX = 3.7795;

function px(mm: number) { return mm * MM_TO_PX; }
function nameSizePx(size: string) { return size === 'xs' ? 16 : size === 's' ? 20 : size === 'm' ? 24 : size === 'l' ? 28 : 32; }
function titleSizePx(size: string) { return size === 's' ? 10 : size === 'm' ? 12 : 14; }
function headingSizePx(size: string) { return size === 's' ? 10 : size === 'm' ? 11 : size === 'l' ? 13 : 15; }
function getAccent(d: DesignSettings) { return d.accentColor === 'none' ? '#374151' : d.accentColor; }

// ─── Google Font loader ───────────────────────────────────────────────────────
function GoogleFontLoader({ fontFamily }: { fontFamily: string }) {
  useEffect(() => {
    const safe = fontFamily.replace(/ /g, '+');
    const id = `gfont-${safe}`;
    if (!document.getElementById(id)) {
      const link = document.createElement('link');
      link.id = id; link.rel = 'stylesheet';
      link.href = `https://fonts.googleapis.com/css2?family=${safe}:wght@400;500;600;700&display=swap`;
      document.head.appendChild(link);
    }
  }, [fontFamily]);
  return null;
}

// ─── Section heading ──────────────────────────────────────────────────────────
function SectionHeading({ title, d, baseFontSize, type }: { title: string; d: DesignSettings; baseFontSize: number; type: string }) {
  const accent = getAccent(d);
  const textColor = d.accentApplyHeadings ? accent : '#111827';
  const lineColor = d.accentApplyHeadingsLine ? accent : '#374151';
  const text = d.sectionHeadingCaps === 'uppercase' ? title.toUpperCase() : title;
  const fontSize = headingSizePx(d.sectionHeadingSize);

  const ICONS: Record<string, string> = { summary: '👤', experience: '💼', projects: '📁', skills: '🧠', education: '🎓', awards: '🏆' };
  const icon = d.sectionHeadingIcons !== 'none' ? ICONS[type] : null;
  const content = <>{icon && <span style={{ fontSize: fontSize - 1, marginRight: 4 }}>{icon}</span>}{text}</>;

  const base: React.CSSProperties = { fontSize, fontWeight: 700, color: textColor, letterSpacing: '0.06em', display: 'flex', alignItems: 'center' };

  if (d.sectionHeadingStyle === 'underline') return (
    <div style={{ marginBottom: 5 }}><div style={base}>{content}</div><div style={{ height: 1, backgroundColor: lineColor, marginTop: 1 }} /></div>
  );
  if (d.sectionHeadingStyle === 'double-underline') return (
    <div style={{ marginBottom: 5 }}><div style={base}>{content}</div><div style={{ height: 1, backgroundColor: lineColor, marginTop: 1 }} /><div style={{ height: 1, backgroundColor: lineColor, marginTop: 2 }} /></div>
  );
  if (d.sectionHeadingStyle === 'box') return (
    <div style={{ ...base, border: `1px solid ${lineColor}`, padding: '2px 6px', display: 'inline-flex', marginBottom: 6 }}>{content}</div>
  );
  if (d.sectionHeadingStyle === 'filled') return (
    <div style={{ ...base, backgroundColor: textColor, color: '#fff', padding: '2px 6px', borderRadius: 2, marginBottom: 6 }}>{content}</div>
  );
  if (d.sectionHeadingStyle === 'line-left') return (
    <div style={{ marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
      <div style={{ width: 3, height: fontSize + 4, backgroundColor: accent, borderRadius: 2, flexShrink: 0 }} />
      <div style={base}>{content}</div>
      <div style={{ flex: 1, height: 1, backgroundColor: '#e5e7eb' }} />
    </div>
  );
  if (d.sectionHeadingStyle === 'overline') return (
    <div style={{ marginBottom: 5 }}><div style={{ height: 1, backgroundColor: lineColor, marginBottom: 2 }} /><div style={base}>{content}</div></div>
  );
  if (d.sectionHeadingStyle === 'wavy') return (
    <div style={{ ...base, textDecoration: `underline wavy ${accent}`, textUnderlineOffset: 3, marginBottom: 6 }}>{content}</div>
  );
  // plain
  return <div style={{ ...base, marginBottom: 5 }}>{content}</div>;
}

// ─── Shared section renderers ─────────────────────────────────────────────────
function renderBullet(text: string, i: number, d: DesignSettings, s: any) {
  return (
    <div key={i} style={{ display: 'flex', gap: 5, marginBottom: 2, paddingLeft: s.indentBody ? 12 : 0 }}>
      <span style={{ flexShrink: 0, marginTop: '0.1em', color: d.accentApplyDots ? getAccent(d) : '#374151' }}>
        {s.listStyle === 'hyphen' ? '–' : '•'}
      </span>
      <span>{text}</span>
    </div>
  );
}

function renderDateLoc(start?: string, end?: string, location?: string, d?: DesignSettings) {
  const dateStr = [start, end].filter(Boolean).join(' – ');
  const parts = [dateStr, location].filter(Boolean).join(' | ');
  if (!parts) return null;
  return <span style={{ color: d?.accentApplyDates ? getAccent(d) : '#6b7280', fontSize: '0.9em', whiteSpace: 'nowrap' }}>{parts}</span>;
}

function getSubStyle(s: any): React.CSSProperties {
  return { fontStyle: s.subtitleStyle === 'italic' ? 'italic' : 'normal', fontWeight: s.subtitleStyle === 'bold' ? 700 : 400, color: '#4b5563' };
}

// ─── Section renderers ────────────────────────────────────────────────────────
function PersonalHeader({ section, d, s, baseFs, narrow = false, contactSplit = false }: { section: any; d: DesignSettings; s: any; baseFs: number; narrow?: boolean; contactSplit?: boolean }) {
  const c = section.content;
  const accent = getAccent(d);
  const nameColor = d.accentApplyName ? accent : '#111827';
  const titleColor = d.accentApplyJobTitle ? accent : '#374151';
  const iconColor = d.accentApplyHeaderIcons ? accent : '#6b7280';
  const align = d.headerAlignment === 'center' ? 'center' : d.headerAlignment === 'right' ? 'flex-end' : 'flex-start';
  const textAlign = d.headerAlignment === 'center' ? 'center' as const : d.headerAlignment === 'right' ? 'right' as const : 'left' as const;

  const contactItems = [
    c.email && { icon: '✉', text: c.email },
    c.phone && { icon: '☎', text: c.phone },
    (c.city || c.country) && { icon: '📍', text: [c.city, c.country].filter(Boolean).join(',') },
    c.portfolio && { icon: '🔗', text: c.portfolio },
    c.linkedin && { icon: 'in', text: c.linkedin },
    c.github && { icon: 'gh', text: c.github },
  ].filter(Boolean) as { icon: string; text: string }[];

  // Top left and right: email/phone on left, location/portfolio/links on right
  const leftContactItems = contactSplit ? contactItems.filter((x) => x.icon === '✉' || x.icon === '☎') : contactItems;
  const rightContactItems = contactSplit ? contactItems.filter((x) => x.icon !== '✉' && x.icon !== '☎') : [];

  const getSep = () => {
    if (d.headerContactStyle === 'bullet') return <span style={{ color: iconColor, margin: '0 6px' }}>•</span>;
    if (d.headerContactStyle === 'bar') return <span style={{ color: '#d1d5db', margin: '0 8px' }}>|</span>;
    return null;
  };

  const renderContactGroup = (items: { icon: string; text: string }[], groupAlign: 'flex-start' | 'flex-end' | 'center') => (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: groupAlign, gap: '8px' }}>
      {items.map((item, i) => (
        <span key={i} style={{ display: 'inline-flex', alignItems: 'center', fontSize: baseFs * 0.88 }}>
          {i > 0 && getSep()}
          {d.headerContactStyle === 'icon' && (
            <span style={{ color: iconColor, marginRight: 3, fontSize: baseFs * 0.82 }}>{item.icon}</span>
          )}
          <span style={{ color: d.linkBlueColor ? '#2563eb' : '#374151' }}>{item.text}</span>
        </span>
      ))}
    </div>
  );

  const photoSizePx = d.photoSize === 'sm' ? 52 : d.photoSize === 'lg' ? 84 : 68;
  const photoEl = d.showPhoto && d.photoUrl ? (
    <img src={d.photoUrl} alt="" style={{
      width: photoSizePx, height: photoSizePx, objectFit: 'cover', flexShrink: 0,
      borderRadius: d.photoShape === 'circle' ? '50%' : d.photoShape === 'rounded' ? 8 : 0,
    }} />
  ) : null;

  const nameEl = (
    <span style={{ fontSize: nameSizePx(d.nameSize), fontWeight: d.nameBold ? 700 : 400, color: nameColor, fontFamily: d.nameFont === 'creative' ? 'Georgia, serif' : 'inherit', lineHeight: 1.1 }}>
      {c.fullName || 'Your Name'}
    </span>
  );
  const titleEl = c.headline ? (
    <span style={{ fontSize: titleSizePx(d.titleSize), color: titleColor, fontStyle: d.titleStyle === 'italic' ? 'italic' : 'normal', fontWeight: d.titleStyle === 'bold' ? 700 : 400, marginLeft: d.titlePlacement === 'same-line' ? 8 : 0 }}>
      {c.headline}
    </span>
  ) : null;

  const contactEl = narrow ? (
    // Narrow column (mix left/right): stack each contact item on its own line
    <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 6, alignItems: textAlign === 'center' ? 'center' : textAlign === 'right' ? 'flex-end' : 'flex-start' }}>
      {contactItems.map((item, i) => (
        <span key={i} style={{ display: 'inline-flex', alignItems: 'center', fontSize: baseFs * 0.85 }}>
          {d.headerContactStyle === 'icon' && (
            <span style={{ color: iconColor, marginRight: 4, fontSize: baseFs * 0.8 }}>{item.icon}</span>
          )}
          <span style={{ color: d.linkBlueColor ? '#2563eb' : '#374151', wordBreak: 'break-all' }}>{item.text}</span>
        </span>
      ))}
    </div>
  ) : contactSplit && (leftContactItems.length > 0 || rightContactItems.length > 0) ? (
    // Top header: contact row with left (email, phone) and right (location, portfolio, links)
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4, width: '100%' }}>
      {leftContactItems.length > 0 && renderContactGroup(leftContactItems, 'flex-start')}
      {rightContactItems.length > 0 && renderContactGroup(rightContactItems, 'flex-end')}
    </div>
  ) : (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: align, gap: '8px', marginTop: 4 }}>
      {contactItems.map((item, i) => (
        <span key={i} style={{ display: 'inline-flex', alignItems: 'center', fontSize: baseFs * 0.88 }}>
          {i > 0 && getSep()}
          {d.headerContactStyle === 'icon' && (
            <span style={{ color: iconColor, marginRight: 3, fontSize: baseFs * 0.82 }}>{item.icon}</span>
          )}
          <span style={{ color: d.linkBlueColor ? '#2563eb' : '#374151' }}>{item.text}</span>
        </span>
      ))}
    </div>
  );

  return (
    <div style={{ textAlign, display: 'flex', gap: 12, alignItems: 'flex-start', justifyContent: align === 'flex-end' ? 'flex-end' : align === 'center' ? 'center' : 'flex-start' }}>
      {photoEl && d.headerAlignment !== 'right' && photoEl}
      <div style={{ flex: 1 }}>
        {d.titlePlacement === 'same-line' && c.headline ? (
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 0, justifyContent: align === 'flex-end' ? 'flex-end' : align === 'center' ? 'center' : 'flex-start' }}>
            {nameEl}{titleEl}
          </div>
        ) : (
          <>
            <div>{nameEl}</div>
            {titleEl && <div>{titleEl}</div>}
          </>
        )}
        {contactEl}
      </div>
      {photoEl && d.headerAlignment === 'right' && photoEl}
    </div>
  );
}

function ExperienceSection({ section, d, s, baseFs }: { section: any; d: DesignSettings; s: any; baseFs: number }) {
  const roles = section.content.roles || [];
  return (
    <div style={{ marginBottom: 10 }}>
      <SectionHeading title={section.title} d={d} baseFontSize={baseFs} type="experience" />
      {roles.map((role: any, i: number) => {
        const titleFirst = d.experienceOrder !== 'company-title';
        const primary = titleFirst ? role.title : role.company;
        const secondary = titleFirst ? role.company : role.title;
        const entrySpacing = s.spaceBetweenEntries * 2 + 4;
        return (
          <div key={i} style={{ marginBottom: entrySpacing }}>
            {s.subtitlePlacement === 'same-line' ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'baseline' }}>
                  <span style={{ fontWeight: 700, fontSize: baseFs }}>{primary}</span>
                  <span style={getSubStyle(s)}>{secondary}</span>
                  {role.location && <span style={{ color: '#9ca3af', fontSize: baseFs * 0.88 }}>{role.location}</span>}
                </div>
                {renderDateLoc(role.startDate, role.endDate, undefined, d)}
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                  <span style={{ fontWeight: 700, fontSize: baseFs }}>{primary}</span>
                  {renderDateLoc(role.startDate, role.endDate, role.location, d)}
                </div>
                <div style={getSubStyle(s)}>{secondary}</div>
              </>
            )}
            <div style={{ marginTop: 2 }}>{(role.bullets || []).map((b: string, j: number) => renderBullet(b, j, d, s))}</div>
          </div>
        );
      })}
    </div>
  );
}

function ProjectsSection({ section, d, s, baseFs }: { section: any; d: DesignSettings; s: any; baseFs: number }) {
  const projects = section.content.projects || [];
  return (
    <div style={{ marginBottom: 10 }}>
      <SectionHeading title={section.title} d={d} baseFontSize={baseFs} type="projects" />
      {projects.map((proj: any, i: number) => (
        <div key={i} style={{ marginBottom: s.spaceBetweenEntries * 2 + 4 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
            <div style={{ display: 'flex', gap: 5, alignItems: 'baseline', flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 700, fontSize: baseFs }}>{proj.name}</span>
              {proj.link && (
                <span style={{ fontSize: baseFs * 0.85, color: d.linkBlueColor ? '#2563eb' : '#6b7280' }}>
                  {d.linkIcon && <span style={{ marginRight: 2 }}>{d.linkIconStyle === 'chain' ? '🔗' : '↗'}</span>}{proj.link}
                </span>
              )}
            </div>
            {renderDateLoc(proj.startDate, proj.endDate, undefined, d)}
          </div>
          {proj.role && <div style={getSubStyle(s)}>{proj.role}</div>}
          <div style={{ marginTop: 2 }}>{(proj.bullets || []).map((b: string, j: number) => renderBullet(b, j, d, s))}</div>
        </div>
      ))}
    </div>
  );
}

function SkillsSection({ section, d, s, baseFs }: { section: any; d: DesignSettings; s: any; baseFs: number }) {
  const groups: SkillGroup[] = section.content.groups || [];
  const accent = getAccent(d);
  const accentDot = d.accentApplyDots ? accent : undefined;
  const subStr = (heading: string) => d.skillsSubinfo === 'colon' ? `${heading}: ` : d.skillsSubinfo === 'bracket' ? `${heading} (` : `${heading} — `;
  const subEnd = () => d.skillsSubinfo === 'bracket' ? ')' : '';

  const renderGroup = (group: SkillGroup) => {
    const layout = d.skillsLayout;

    if (layout === 'bubble') return (
      <div key={group.id} style={{ marginBottom: 4 }}>
        <span style={{ fontWeight: 600, fontSize: baseFs }}>{subStr(group.heading)}</span>
        {group.items.map((item, i) => (
          <span key={i} style={{ display: 'inline-block', background: '#f3f4f6', border: '1px solid #e5e7eb', borderRadius: 20, padding: '1px 7px', fontSize: baseFs * 0.9, marginRight: 3, marginBottom: 2 }}>{item}</span>
        ))}
        {d.skillsSubinfo === 'bracket' && <span style={{ fontWeight: 600 }}>)</span>}
      </div>
    );

    if (layout === 'level') {
      const levelStyle = (d as any).skillsLevelStyle || 'text';
      return (
        <div key={group.id} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
          <span style={{ fontWeight: 600, fontSize: baseFs, minWidth: 80 }}>{group.heading}</span>
          <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
            {group.items.map((item, i) => {
              if (levelStyle === 'dots') return (
                <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: baseFs }}>
                  <span style={{ width: 7, height: 7, borderRadius: '50%', background: accentDot || '#374151', display: 'inline-block' }} />
                  {item}
                </span>
              );
              if (levelStyle === 'bar') return (
                <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: baseFs }}>
                  <span style={{ width: 20, height: 4, borderRadius: 2, background: accentDot || '#374151', display: 'inline-block' }} />
                  {item}
                </span>
              );
              // text (default)
              return <span key={i} style={{ background: accentDot || '#374151', color: '#fff', borderRadius: 3, padding: '1px 6px', fontSize: baseFs * 0.85 }}>{item}</span>;
            })}
          </div>
        </div>
      );
    }

    if (layout === 'compact') {
      const compactStyle = (d as any).skillsCompactStyle || 'bullet';
      if (compactStyle === 'pipe') return (
        <div key={group.id} style={{ marginBottom: 3 }}>
          <span style={{ fontWeight: 600, fontSize: baseFs }}>{subStr(group.heading)}</span>
          {group.items.map((item, i) => <span key={i} style={{ fontSize: baseFs }}>{i > 0 && <span style={{ color: '#d1d5db', margin: '0 4px' }}>|</span>}{item}</span>)}
          {subEnd() && <span style={{ fontWeight: 600 }}>{subEnd()}</span>}
        </div>
      );
      if (compactStyle === 'newline') return (
        <div key={group.id} style={{ marginBottom: 3 }}>
          <span style={{ fontWeight: 600, fontSize: baseFs, display: 'block' }}>{group.heading}</span>
          {group.items.map((item, i) => <div key={i} style={{ fontSize: baseFs }}>• {item}</div>)}
        </div>
      );
      if (compactStyle === 'comma') return (
        <div key={group.id} style={{ marginBottom: 3 }}>
          <span style={{ fontWeight: 600, fontSize: baseFs }}>{subStr(group.heading)}</span>
          <span style={{ fontSize: baseFs }}>{group.items.join(', ')}{subEnd()}</span>
        </div>
      );
      // bullet (default)
      return (
        <div key={group.id} style={{ marginBottom: 3 }}>
          <span style={{ fontWeight: 600, fontSize: baseFs }}>{subStr(group.heading)}</span>
          <span style={{ fontSize: baseFs }}>• {group.items.join(' • ')}{subEnd()}</span>
        </div>
      );
    }

    if (layout === 'pipe') return (
      <div key={group.id} style={{ marginBottom: 3 }}>
        <span style={{ fontWeight: 600, fontSize: baseFs }}>{subStr(group.heading)}</span>
        {group.items.map((item, i) => <span key={i} style={{ fontSize: baseFs }}>{i > 0 && <span style={{ color: '#d1d5db', margin: '0 4px' }}>|</span>}{item}</span>)}
      </div>
    );
    if (layout === 'newline') return (
      <div key={group.id} style={{ marginBottom: 3 }}>
        <span style={{ fontWeight: 600, fontSize: baseFs, display: 'block' }}>{group.heading}</span>
        {group.items.map((item, i) => <div key={i} style={{ fontSize: baseFs }}>{item}</div>)}
      </div>
    );
    if (layout === 'comma') return (
      <div key={group.id} style={{ marginBottom: 3 }}>
        <span style={{ fontWeight: 600, fontSize: baseFs }}>{subStr(group.heading)}</span>
        <span style={{ fontSize: baseFs }}>{group.items.join(', ')}{subEnd()}</span>
      </div>
    );
    // grid (default) - uses skillsColumns for column count
    return (
      <div key={group.id} style={{ marginBottom: 3 }}>
        <span style={{ fontWeight: 600, fontSize: baseFs }}>{subStr(group.heading)}</span>
        <span style={{ fontSize: baseFs }}>{group.items.join(', ')}{subEnd()}</span>
      </div>
    );
  };

  return (
    <div style={{ marginBottom: 10 }}>
      <SectionHeading title={section.title} d={d} baseFontSize={baseFs} type="skills" />
      {d.skillsLayout === 'grid' && d.skillsColumns > 1 ? (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${d.skillsColumns}, 1fr)`, gap: '0 12px' }}>
          {groups.map(renderGroup)}
        </div>
      ) : <div>{groups.map(renderGroup)}</div>}
    </div>
  );
}

function EducationSection({ section, d, s, baseFs }: { section: any; d: DesignSettings; s: any; baseFs: number }) {
  const schools = section.content.schools || [];
  const schoolFirst = d.educationOrder === 'school-degree';
  return (
    <div style={{ marginBottom: 10 }}>
      <SectionHeading title={section.title} d={d} baseFontSize={baseFs} type="education" />
      {schools.map((edu: any, i: number) => {
        const primary = schoolFirst ? edu.school : `${edu.degree}${edu.field ? ` in ${edu.field}` : ''}`;
        const secondary = schoolFirst ? `${edu.degree}${edu.field ? ` in ${edu.field}` : ''}` : edu.school;
        return (
          <div key={i} style={{ marginBottom: s.spaceBetweenEntries * 2 + 4 }}>
            {s.subtitlePlacement === 'same-line' ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'baseline' }}>
                  <span style={{ fontWeight: 700, fontSize: baseFs }}>{primary}</span>
                  <span style={getSubStyle(s)}>{secondary}</span>
                </div>
                {renderDateLoc(edu.startDate, edu.endDate, edu.location, d)}
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <span style={{ fontWeight: 700, fontSize: baseFs }}>{primary}</span>
                  {renderDateLoc(edu.startDate, edu.endDate, edu.location, d)}
                </div>
                <div style={getSubStyle(s)}>{secondary}</div>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

function SummarySection({ section, d, s, baseFs }: { section: any; d: DesignSettings; s: any; baseFs: number }) {
  return (
    <div style={{ marginBottom: 10 }}>
      {d.showProfileHeading && <SectionHeading title={section.title} d={d} baseFontSize={baseFs} type="summary" />}
      <p style={{ fontSize: baseFs, lineHeight: s.lineHeight, color: '#374151', margin: 0 }}>{section.content.text}</p>
    </div>
  );
}

function AwardsSection({ section, d, s, baseFs }: { section: any; d: DesignSettings; s: any; baseFs: number }) {
  const certs = section.content.certifications || [];
  return (
    <div style={{ marginBottom: 10 }}>
      <SectionHeading title={section.title} d={d} baseFontSize={baseFs} type="awards" />
      {certs.map((cert: any, i: number) => (
        <div key={i} style={{ marginBottom: s.spaceBetweenEntries * 2 + 4 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span style={{ fontWeight: 700, fontSize: baseFs }}>{cert.name}</span>
            {cert.issueDate && <span style={{ color: '#6b7280', fontSize: baseFs * 0.9 }}>{cert.issueDate}</span>}
          </div>
          <div style={getSubStyle(s)}>{cert.issuer}</div>
        </div>
      ))}
    </div>
  );
}

function GenericSection({ section, d, s, baseFs }: { section: any; d: DesignSettings; s: any; baseFs: number }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <SectionHeading title={section.title} d={d} baseFontSize={baseFs} type="custom" />
      <p style={{ fontSize: baseFs, color: '#374151', lineHeight: s.lineHeight, margin: 0 }}>{section.content.text || ''}</p>
    </div>
  );
}

// ─── Dispatch section renderer ────────────────────────────────────────────────
function RenderSection({ section, d, s, baseFs }: { section: any; d: DesignSettings; s: any; baseFs: number }) {
  const props = { section, d, s, baseFs };
  switch (section.type) {
    case 'experience': return <ExperienceSection {...props} />;
    case 'projects': return <ProjectsSection {...props} />;
    case 'skills': return <SkillsSection {...props} />;
    case 'education': return <EducationSection {...props} />;
    case 'summary': return <SummarySection {...props} />;
    case 'awards': return <AwardsSection {...props} />;
    case 'personal-info': return null; // handled separately
    default: return <GenericSection {...props} />;
  }
}

// ─── Main export ──────────────────────────────────────────────────────────────
export function ResumePreview({ version }: { version: ResumeVersion }) {
  const { settings: s, sections } = version;
  const d = s.design;

  const paperW = s.paperSize === 'Letter' ? LETTER_WIDTH_MM : A4_WIDTH_MM;
  const paperH = s.paperSize === 'Letter' ? LETTER_HEIGHT_MM : A4_HEIGHT_MM;
  const widthPx = px(paperW);
  const heightPx = px(paperH);
  const marginH = px(s.marginLeftRight);
  const marginV = px(s.marginTopBottom);
  const baseFs = s.fontSize;

  const visibleSections = [...sections].filter(sec => sec.visible).sort((a, b) => a.order - b.order);
  const personalSection = visibleSections.find(sec => sec.type === 'personal-info');
  const bodySections = visibleSections.filter(sec => sec.type !== 'personal-info');

  const fontFamily = `'${d.fontFamily}', ${d.fontCategory === 'serif' ? 'Georgia, serif' : d.fontCategory === 'mono' ? 'monospace' : 'Arial, sans-serif'}`;

  const baseStyle: React.CSSProperties = {
    fontFamily,
    fontSize: baseFs,
    lineHeight: s.lineHeight,
    color: '#111827',
    WebkitFontSmoothing: 'antialiased',
  };

  // ── Determine column split ──────────────────────────────────────────────────
  // For Two/Mix: split body sections into left and right columns
  // For One: all body sections in one column
  const isMultiCol = s.layoutColumns === 'two' || s.layoutColumns === 'mix';
  const leftPct = s.columnWidthLeft / 100;
  const rightPct = 1 - leftPct;
  const gap = 14; // gap between columns in px

  // For Two/Mix split: first half goes left, second goes right (simple split)
  const splitIdx = Math.ceil(bodySections.length / 2);
  const leftSections = bodySections.slice(0, splitIdx);
  const rightSections = bodySections.slice(splitIdx);

  // Content width inside margins
  const contentW = widthPx - marginH * 2;
  const hp = s.headerPosition ?? 'top';

  // ── Render header section ──────────────────────────────────────────────────
  // When Two/Mix + Header Top: contact row is split (left = email/phone, right = location/links)
  const headerEl = personalSection ? (
    <PersonalHeader
      section={personalSection}
      d={d}
      s={s}
      baseFs={baseFs}
      contactSplit={isMultiCol && hp === 'top'}
    />
  ) : null;

  // ── Layout renderer ────────────────────────────────────────────────────────
  const renderSingleCol = (secs: typeof bodySections) => (
    <div>{secs.map(sec => <RenderSection key={sec.id} section={sec} d={d} s={s} baseFs={baseFs} />)}</div>
  );

  const renderTwoCol = (leftSecs: typeof bodySections, rightSecs: typeof bodySections) => {
    const leftW = contentW * leftPct - gap / 2;
    const rightW = contentW * rightPct - gap / 2;
    return (
      <div style={{ display: 'flex', gap, alignItems: 'flex-start' }}>
        <div style={{ width: leftW, flexShrink: 0 }}>
          {leftSecs.map(sec => <RenderSection key={sec.id} section={sec} d={d} s={s} baseFs={baseFs} />)}
        </div>
        <div style={{ width: rightW, flexShrink: 0 }}>
          {rightSecs.map(sec => <RenderSection key={sec.id} section={sec} d={d} s={s} baseFs={baseFs} />)}
        </div>
      </div>
    );
  };

  // ── Compose final layout based on columns + headerPosition ────────────────
  /*
   * ONE column → header on top, all body in one column (no headerPosition option)
   *
   * TWO columns + headerPosition=top    → header full-width on top, body in 2 cols
   * TWO columns + headerPosition=left   → header in left col, body right col (2 cols side by side)
   * TWO columns + headerPosition=right  → header in right col, body left col (2 cols side by side)
   *
   * MIX columns + headerPosition=top    → header full-width on top, body in ONE column (single column)
   * MIX columns + headerPosition=left   → header in left col, body in single column on right
   * MIX columns + headerPosition=right  → header in right col, body in single column on left
   */

  let bodyEl: React.ReactNode;

  if (!isMultiCol) {
    // ONE column — simple, no header position
    bodyEl = (
      <div style={{ padding: `${marginV}px ${marginH}px` }}>
        {headerEl && <div style={{ marginBottom: 10 }}>{headerEl}</div>}
        {renderSingleCol(bodySections)}
      </div>
    );
  } else if (s.layoutColumns === 'two') {
    if (hp === 'top') {
      // Header full-width on top, body split into 2 cols
      bodyEl = (
        <div style={{ padding: `${marginV}px ${marginH}px` }}>
          {headerEl && <div style={{ marginBottom: 10 }}>{headerEl}</div>}
          {renderTwoCol(leftSections, rightSections)}
        </div>
      );
    } else if (hp === 'left') {
      // Header in left col, body sections in right col (but both are full-height columns)
      const leftW = contentW * leftPct - gap / 2;
      const rightW = contentW * rightPct - gap / 2;
      bodyEl = (
        <div style={{ padding: `${marginV}px ${marginH}px`, display: 'flex', gap, alignItems: 'flex-start' }}>
          <div style={{ width: leftW, flexShrink: 0 }}>
            {headerEl}
            <div style={{ marginTop: 10 }}>
              {leftSections.map(sec => <RenderSection key={sec.id} section={sec} d={d} s={s} baseFs={baseFs} />)}
            </div>
          </div>
          <div style={{ width: rightW, flexShrink: 0 }}>
            {rightSections.map(sec => <RenderSection key={sec.id} section={sec} d={d} s={s} baseFs={baseFs} />)}
          </div>
        </div>
      );
    } else {
      // Header in right col
      const leftW = contentW * leftPct - gap / 2;
      const rightW = contentW * rightPct - gap / 2;
      bodyEl = (
        <div style={{ padding: `${marginV}px ${marginH}px`, display: 'flex', gap, alignItems: 'flex-start' }}>
          <div style={{ width: leftW, flexShrink: 0 }}>
            {leftSections.map(sec => <RenderSection key={sec.id} section={sec} d={d} s={s} baseFs={baseFs} />)}
          </div>
          <div style={{ width: rightW, flexShrink: 0 }}>
            {headerEl}
            <div style={{ marginTop: 10 }}>
              {rightSections.map(sec => <RenderSection key={sec.id} section={sec} d={d} s={s} baseFs={baseFs} />)}
            </div>
          </div>
        </div>
      );
    }
  } else {
    // MIX layout — body always single column
    if (hp === 'top') {
      // Header full-width on top, body in one column
      bodyEl = (
        <div style={{ padding: `${marginV}px ${marginH}px` }}>
          {headerEl && <div style={{ marginBottom: 10 }}>{headerEl}</div>}
          {renderSingleCol(bodySections)}
        </div>
      );
    } else if (hp === 'left') {
      // Header on left only; body full width below (like One column)
      const leftW = contentW * leftPct - gap / 2;
      const rightW = contentW * rightPct - gap / 2;
      bodyEl = (
        <div style={{ padding: `${marginV}px ${marginH}px` }}>
          <div style={{ display: 'flex', gap, alignItems: 'flex-start', marginBottom: 10 }}>
            <div style={{ width: leftW, flexShrink: 0 }}>
              {personalSection && <PersonalHeader section={personalSection} d={d} s={s} baseFs={baseFs} narrow={true} />}
            </div>
            <div style={{ width: rightW, flexShrink: 0 }} />
          </div>
          <div style={{ width: '100%' }}>{renderSingleCol(bodySections)}</div>
        </div>
      );
    } else {
      // Header on right only; body full width below (like One column)
      const leftW = contentW * leftPct - gap / 2;
      const rightW = contentW * rightPct - gap / 2;
      bodyEl = (
        <div style={{ padding: `${marginV}px ${marginH}px` }}>
          <div style={{ display: 'flex', gap, alignItems: 'flex-start', marginBottom: 10 }}>
            <div style={{ width: leftW, flexShrink: 0 }} />
            <div style={{ width: rightW, flexShrink: 0 }}>
              {personalSection && <PersonalHeader section={personalSection} d={d} s={s} baseFs={baseFs} narrow={true} />}
            </div>
          </div>
          <div style={{ width: '100%' }}>{renderSingleCol(bodySections)}</div>
        </div>
      );
    }
  }

  return (
    <>
      <GoogleFontLoader fontFamily={d.fontFamily} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24, alignItems: 'center' }}>
        <div
          style={{
            width: widthPx,
            minHeight: heightPx,
            background: '#fff',
            boxShadow: '0 4px 24px rgba(0,0,0,0.13)',
            position: 'relative',
            // Allow content to overflow naturally and create multi-page appearance
            overflow: 'visible',
          }}
        >
          <div style={{ ...baseStyle }}>{bodyEl}</div>

          {/* Page break guide lines - show at every page height */}
          {[1, 2, 3].map(n => (
            <div key={n} style={{ position: 'absolute', top: heightPx * n, left: 0, right: 0, height: 0, borderTop: '1.5px dashed #93c5fd', pointerEvents: 'none', zIndex: 10 }} />
          ))}

          {/* Footer */}
          {d.showFooter && (
            <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 18, borderTop: '1px solid #e5e7eb', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `0 ${marginH}px`, fontSize: baseFs * 0.8, color: '#9ca3af', background: '#fff' }}>
              {d.footerEmail && <span>{personalSection?.content.email}</span>}
              {d.footerName && <span>{personalSection?.content.fullName}</span>}
              {d.footerPageNumbers && <span>1</span>}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export default ResumePreview;
