import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  Code2,
  Copy,
  Download,
  FileJson,
  FileText,
  HelpCircle,
  Loader2,
  Mail,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Ticket,
  User,
  UserCheck,
  Users,
} from 'lucide-react';
import type { MainView, TrackMode } from '../types';
import {
  STUDY_JSON_SCHEMA_FIELDS,
  STUDY_JSON_SCHEMA_TEMPLATE,
  TICKET_JSON_SCHEMA_FIELDS,
  TICKET_JSON_SCHEMA_TEMPLATE,
  downloadJsonFile,
} from '../utils/personalShare';

export type InfoTabId = 'guide' | 'schema' | 'rules' | 'contact';

interface PlatformInfoViewProps {
  initialTab?: InfoTabId;
  isAdmin?: boolean;
  onNavigate: (view: MainView) => void;
  onSwitchTrack: (track: TrackMode) => void;
  onOpenFriends: () => void;
  onOpenChat: () => void;
}

const AUTHOR_NAME = 'Luka Rokva';
const AUTHOR_EMAIL = 'rokva.luka555@gmail.com';

export const PlatformInfoView: React.FC<PlatformInfoViewProps> = ({
  initialTab = 'guide',
  onNavigate,
  onSwitchTrack,
  onOpenFriends,
  onOpenChat,
}) => {
  const [tab, setTab] = useState<InfoTabId>(initialTab);
  const [copiedSchema, setCopiedSchema] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [feedbackTopic, setFeedbackTopic] = useState<'bug' | 'feature' | 'content' | 'general'>('general');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [sendingFeedback, setSendingFeedback] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');

  const [schemaVariant, setSchemaVariant] = useState<'mc' | 'ticket'>('mc');

  React.useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const sampleJsonText = JSON.stringify(
    schemaVariant === 'ticket' ? TICKET_JSON_SCHEMA_TEMPLATE : STUDY_JSON_SCHEMA_TEMPLATE,
    null,
    2
  );
  const activeSchemaFields =
    schemaVariant === 'ticket' ? TICKET_JSON_SCHEMA_FIELDS : STUDY_JSON_SCHEMA_FIELDS;

  const handleCopySchema = async () => {
    try {
      await navigator.clipboard.writeText(sampleJsonText);
      setCopiedSchema(true);
      setTimeout(() => setCopiedSchema(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(AUTHOR_EMAIL);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // ignore
    }
  };

  const topicLabels: Record<typeof feedbackTopic, string> = {
    general: 'ზოგადი კითხვა',
    bug: 'ტექნიკური ხარვეზი',
    feature: 'ახალი ფუნქციის იდეა',
    content: 'სასწავლო მასალა / ტესტები',
  };

  const handleSendFeedback = async () => {
    const text = feedbackMsg.trim();
    if (!text || sendingFeedback) {
      setFeedbackError('გთხოვ ჩაწერე შეტყობინება გაგზავნამდე.');
      return;
    }
    setSendingFeedback(true);
    setFeedbackError('');
    setFeedbackSent(false);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: feedbackTopic,
          comment: `[${topicLabels[feedbackTopic]}] ${text}`,
          rating: 5,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'გაგზავნა ვერ მოხერხდა.');
      }
      setFeedbackMsg('');
      setFeedbackSent(true);
      setTimeout(() => setFeedbackSent(false), 4000);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'გაგზავნა ვერ მოხერხდა.');
    } finally {
      setSendingFeedback(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div
        className="card p-5 md:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        style={{
          background: 'linear-gradient(135deg, var(--card) 0%, var(--subj-soft) 100%)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--subj-text)' }}>
            <BookOpen size={14} />
            <span>ოფიციალური გზამკვლევი და დოკუმენტაცია</span>
          </div>
          <h1 className="text-xl md:text-2xl font-extrabold tracking-tight" style={{ color: 'var(--text)' }}>
            ერთიანი საგამოცდო პლატფორმა — წესები, ინსტრუქციები და JSON სქემა
          </h1>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
            აქ ნახავ პლატფორმის გამოყენების სრულ ინსტრუქციას, ტესტების ფაილით იმპორტის JSON სქემას, გამოყენების წესებს და ავტორის საკონტაქტო ინფორმაციას.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              onSwitchTrack('personal');
              onNavigate('personal_builder');
            }}
            className="ep-btn primary ep-oct-btn !py-2 !px-3.5 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <User size={14} />
            <span>პირადი სივრცე &amp; გაზიარება</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="ep-btn !py-2 !px-3.5 text-xs"
          >
            ← მთავარზე დაბრუნება
          </button>
        </div>
      </div>

      {/* Section Switcher */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="ინფორმაციის სექციები">
        {[
          { id: 'guide' as const, label: 'ინსტრუქციები', icon: <HelpCircle size={15} /> },
          { id: 'schema' as const, label: 'JSON სქემა და ფაილით ტესტები', icon: <FileJson size={15} /> },
          { id: 'rules' as const, label: 'წესები და პოლიტიკა', icon: <ShieldCheck size={15} /> },
          { id: 'contact' as const, label: 'ავტორი და კონტაქტი', icon: <Mail size={15} /> },
        ].map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className="ep-btn flex items-center gap-2 text-xs font-bold !py-2 !px-3.5"
              style={
                active
                  ? {
                      background: 'var(--subj-soft)',
                      color: 'var(--subj-text)',
                      borderColor: 'var(--subj-accent)',
                    }
                  : undefined
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Guide */}
      {tab === 'guide' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="card p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}>
                <BookOpen size={17} />
              </span>
              <div>
                <h2 className="text-base font-extrabold" style={{ color: 'var(--text)' }}>1. სამი სასწავლო სივრცე</h2>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>ბსსა · აბიტურიენტები · პირადი სივრცე</p>
              </div>
            </div>
            <ul className="space-y-2 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
              <li>
                <strong style={{ color: 'var(--text)' }}>ბსსა სტუდენტები და აბიტურიენტები:</strong> ოფიციალური დამოწმებული სავარჯიშო ბაზები, ტესტები, ბილეთები და PDF მასალები, რომლებსაც დეველოპერი ანახლებს ყველასთვის ერთდროულად.
              </li>
              <li>
                <strong style={{ color: 'var(--text)' }}>პირადი სივრცე:</strong> შენი თავისუფალი სამუშაო გარემო — შეგიძლია დაამატო ნებისმიერი საგანი, ტესტი, ბილეთი, კონსპექტი და გააზიარო კოდით ან ფაილით.
              </li>
            </ul>
          </div>

          <div className="card p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}>
                <Sparkles size={17} />
              </span>
              <div>
                <h2 className="text-base font-extrabold" style={{ color: 'var(--text)' }}>2. ტესტებისა და მასალების გაზიარება</h2>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>კოდი PS-XXXXXX · ბმული · ჩატი · JSON</p>
              </div>
            </div>
            <ul className="space-y-2 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
              <li>
                შედი <strong style={{ color: 'var(--text)' }}>პირადი სივრცე → მასალის დამატება</strong> განყოფილებაში და მონიშნე ერთი ან რამდენიმე საგანი.
              </li>
              <li>
                დააჭირე <strong style={{ color: 'var(--text)' }}>„კოდის შექმნას“</strong> — მიიღებ უნიკალურ კოდს (<code className="font-mono">PS-XXXXXX</code>), პირდაპირ ბმულს და ღილაკებს საერთო ჩატში ან მეგობრისთვის DM-ში გასაგზავნად.
              </li>
              <li>
                მეგობრებს ჩატში გამოუჩნდებათ ინტერაქტიული ბარათი ღილაკით <strong style={{ color: 'var(--text)' }}>„დამატება პირად სივრცეში“</strong>.
              </li>
            </ul>
          </div>

          <div className="card p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}>
                <Users size={17} />
              </span>
              <div>
                <h2 className="text-base font-extrabold" style={{ color: 'var(--text)' }}>3. მეგობრები, ჩატი და 1v1 დუელი</h2>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>სტუდენტური კოდი ST-XXXXXX</p>
              </div>
            </div>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
              გაუზიარე შენი სტუდენტური კოდი ან მოწვევის ბმული მეგობრებს. დამატების შემდეგ შეძლებთ პირად მიმოწერას, სასწავლო მასალების გაცვლას და რეალურ დროში <strong style={{ color: 'var(--text)' }}>1v1 ვიქტორინის დუელს</strong>.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" onClick={onOpenFriends} className="ep-btn !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5">
                <Users size={14} />
                <span>მეგობრების გახსნა</span>
              </button>
              <button type="button" onClick={onOpenChat} className="ep-btn !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5">
                <MessageSquare size={14} />
                <span>საერთო ჩატი / DM</span>
              </button>
            </div>
          </div>

          <div className="card p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}>
                <UserCheck size={17} />
              </span>
              <div>
                <h2 className="text-base font-extrabold" style={{ color: 'var(--text)' }}>4. ავტორიზაცია და ღრუბლოვანი სინქრონიზაცია</h2>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>სტატისტიკა · ფლეშ-ბარათები · მიღწევები</p>
              </div>
            </div>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
              ანგარიშში შესვლის შემდეგ შენი პროგრესი, ფლეშ-ბარათები (SM-2 ალგორითმი), GPA კალკულატორის მონაცემები და პირადი საგნები ინახება ღრუბელში და სინქრონიზდება სხვა მოწყობილობებზეც.
            </p>
          </div>
        </div>
      )}

      {/* TAB 2: JSON Schema */}
      {tab === 'schema' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold flex items-center gap-2" style={{ color: 'var(--text)' }}>
                  <FileJson size={18} style={{ color: 'var(--subj-text)' }} />
                  <span>მეთოდი A: JSON ფაილით მყისიერი შექმნა</span>
                </h2>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded" style={{ background: 'var(--subj-soft)', color: 'var(--subj-text)' }}>
                  AI-ს გარეშე · 100% სიზუსტე
                </span>
              </div>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
                დიახ — ფაილის ჩაგდებით ტესტების, ბილეთებისა და კონსპექტების ავტომატურად გამოჩენას აკეთებს ზუსტად <strong style={{ color: 'var(--text)' }}>.json</strong> ფაილი! ჩააგდე შაბლონის შესაბამისი JSON ფაილი <strong style={{ color: 'var(--text)' }}>„მასალის დამატება“</strong> გვერდზე და საგანი წამებში დაემატება.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => downloadJsonFile('tests_4options_template.json', STUDY_JSON_SCHEMA_TEMPLATE)}
                  className="ep-btn primary !py-2 !px-3.5 text-xs font-bold flex items-center gap-1.5"
                >
                  <Download size={14} />
                  <span>ტესტების JSON (4 პასუხი)</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadJsonFile('tickets_qa_template.json', TICKET_JSON_SCHEMA_TEMPLATE)}
                  className="ep-btn primary !py-2 !px-3.5 text-xs font-bold flex items-center gap-1.5"
                >
                  <Download size={14} />
                  <span>ბილეთების JSON (კითხვა + პასუხი)</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopySchema}
                  className="ep-btn !py-2 !px-3.5 text-xs font-bold flex items-center gap-1.5"
                >
                  {copiedSchema ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedSchema ? 'დაკოპირდა!' : 'JSON ნიმუშის კოპირება'}</span>
                </button>
              </div>
            </div>

            <div className="card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold flex items-center gap-2" style={{ color: 'var(--text)' }}>
                  <Sparkles size={18} style={{ color: 'var(--subj-text)' }} />
                  <span>მეთოდი B: PDF / Word / ფოტო → AI ტესტები</span>
                </h2>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded" style={{ background: 'var(--surface)', color: 'var(--muted)', border: '1px solid var(--border)' }}>
                  Gemini AI გენერატორი
                </span>
              </div>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
                თუ გაქვს ჩვეულებრივი ლექციის <strong style={{ color: 'var(--text)' }}>PDF, DOCX, TXT</strong> ან კონსპექტის ფოტო (და არა JSON), ჩააგდე ის <strong style={{ color: 'var(--text)' }}>„მასალის დამატება“</strong> გვერდზე და Gemini AI ავტომატურად გადააქცევს მას ტესტურ კითხვებად.
              </p>
              <button
                type="button"
                onClick={() => {
                  onSwitchTrack('personal');
                  onNavigate('personal_builder');
                }}
                className="ep-btn !py-2 !px-3.5 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus size={14} />
                <span>გადასვლა მასალის დამატებაზე →</span>
              </button>
            </div>
          </div>

          {/* Field Specification Table */}
          <div className="card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold flex items-center gap-2" style={{ color: 'var(--text)' }}>
                <Code2 size={16} style={{ color: 'var(--subj-text)' }} />
                <span>JSON სქემის ველების აღწერა</span>
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSchemaVariant('mc')}
                  className={`ep-btn !py-1 !px-2.5 text-[11px] font-bold inline-flex items-center gap-1 ${schemaVariant === 'mc' ? 'primary' : ''}`}
                >
                  <FileText size={12} />
                  <span>4-პასუხიანი ტესტები</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSchemaVariant('ticket')}
                  className={`ep-btn !py-1 !px-2.5 text-[11px] font-bold inline-flex items-center gap-1 ${schemaVariant === 'ticket' ? 'primary' : ''}`}
                >
                  <Ticket size={12} />
                  <span>ბილეთები</span>
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--muted)' }}>
                    <th className="py-2 pr-3 font-bold">ველი</th>
                    <th className="py-2 pr-3 font-bold">ტიპი</th>
                    <th className="py-2 font-bold">დანიშნულება</th>
                  </tr>
                </thead>
                <tbody>
                  {activeSchemaFields.map((row) => (
                    <tr key={row.field} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td className="py-2 pr-3 font-mono font-semibold whitespace-nowrap" style={{ color: 'var(--subj-text)' }}>
                        {row.field}
                      </td>
                      <td className="py-2 pr-3 font-mono whitespace-nowrap" style={{ color: 'var(--muted)' }}>
                        {row.type}
                      </td>
                      <td className="py-2" style={{ color: 'var(--text)' }}>
                        {row.desc}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Live Copyable JSON Code */}
          <div className="card p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold" style={{ color: 'var(--text)' }}>
                {schemaVariant === 'ticket'
                  ? 'ბილეთების JSON მაგალითი (კითხვა + პასუხი)'
                  : 'ტესტების JSON მაგალითი (4-პასუხიანი კითხვები)'}
              </span>
              <button
                type="button"
                onClick={handleCopySchema}
                className="ep-btn !py-1 !px-2.5 text-[11px] inline-flex items-center gap-1"
              >
                {copiedSchema ? <Check size={12} /> : <Copy size={12} />}
                <span>{copiedSchema ? 'დაკოპირებულია' : 'კოპირება'}</span>
              </button>
            </div>
            <pre
              className="p-3.5 rounded-lg text-[11px] font-mono overflow-x-auto leading-relaxed"
              style={{
                background: 'var(--bg)',
                border: '1px solid var(--border)',
                color: 'var(--text)',
                maxHeight: '340px',
              }}
            >
              {sampleJsonText}
            </pre>
          </div>
        </div>
      )}

      {/* TAB 3: Rules & Policy */}
      {tab === 'rules' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="card p-5 space-y-2.5">
            <h2 className="text-base font-extrabold" style={{ color: 'var(--text)' }}>
              1. საზოგადოებრივი ჩატისა და გაზიარების წესები
            </h2>
            <ul className="space-y-2 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
              <li>• აკრძალულია შეურაცხმყოფელი, სპამური ან არაეთიკური შეტყობინებების გავრცელება საერთო ჩატში.</li>
              <li>• გაზიარებული ტესტები და კონსპექტები უნდა შეესაბამებოდეს სასწავლო მიზნებს და არ უნდა არღვევდეს საავტორო უფლებებს.</li>
              <li>• ნებისმიერი უკანონო ან შეუსაბამო მასალა შეიძლება წაიშალოს მოდერაციის მიერ გაფრთხილების გარეშე.</li>
            </ul>
          </div>

          <div className="card p-5 space-y-2.5">
            <h2 className="text-base font-extrabold" style={{ color: 'var(--text)' }}>
              2. ბაზების სტრუქტურა და პასუხისმგებლობა
            </h2>
            <ul className="space-y-2 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
              <li>• <strong style={{ color: 'var(--text)' }}>ბსსა და აბიტურიენტების სივრცე:</strong> მასალებს ამატებს და ამოწმებს მხოლოდ ადმინისტრატორი/დეველოპერი სტუდენტებისთვის სტაბილური ხარისხის შესანარჩუნებლად.</li>
              <li>• <strong style={{ color: 'var(--text)' }}>პირადი სივრცე:</strong> მომხმარებლის მიერ შექმნილ და გაზიარებულ ტესტებზე პასუხისმგებლობა ეკისრება უშუალოდ შემქმნელს.</li>
              <li>• პლატფორმა განკუთვნილია ცოდნის შემოწმებისა და თვითმომზადებისთვის.</li>
            </ul>
          </div>

          <div className="card p-5 space-y-2.5 md:col-span-2">
            <h2 className="text-base font-extrabold" style={{ color: 'var(--text)' }}>
              3. მონაცემთა კონფიდენციალურობა და უსაფრთხოება
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
              შენი სასწავლო პროგრესი, პირადი კონსპექტები და ანგარიშის მონაცემები დაცულია Supabase ავტორიზაციითა და უსაფრთხოების პოლიტიკით (RLS). გაზიარების კოდით (<code className="font-mono">PS-XXXXXX</code>) საჯარო ხდება მხოლოდ ის კონკრეტული საგანი/კონსპექტი, რომელსაც თავად აირჩევ გასაზიარებლად.
            </p>
          </div>
        </div>
      )}

      {/* TAB 4: Author & Contacts */}
      {tab === 'contact' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div className="card p-5 md:p-6 space-y-4 lg:col-span-2">
            <div className="flex items-center gap-3.5">
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center font-extrabold text-base shrink-0"
                style={{
                  background: 'var(--subj-soft)',
                  color: 'var(--subj-text)',
                  border: '1px solid var(--subj-accent)',
                }}
              >
                LR
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--subj-text)' }}>
                  პლატფორმის ავტორი და დეველოპერი
                </div>
                <h2 className="text-lg font-extrabold" style={{ color: 'var(--text)' }}>
                  {AUTHOR_NAME}
                </h2>
              </div>
            </div>

            <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
              „ერთიანი საგამოცდო პლატფორმა“ შექმნილია ბსსა-ს სტუდენტებისა და აბიტურიენტებისთვის — ერთ სივრცეში გაერთიანებული ტესტებით, ფლეშ-ბარათებით, დუელებითა და კონსპექტების გაზიარების სისტემით.
            </p>

            <div
              className="p-3.5 rounded-xl space-y-2"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
            >
              <div className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                ოფიციალური ელ-ფოსტა
              </div>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <a
                  href={`mailto:${AUTHOR_EMAIL}`}
                  className="text-sm font-mono font-bold hover:underline"
                  style={{ color: 'var(--subj-text)' }}
                >
                  {AUTHOR_EMAIL}
                </a>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="ep-btn !py-1 !px-2.5 text-xs flex items-center gap-1"
                >
                  {copiedEmail ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedEmail ? 'დაკოპირდა' : 'კოპირება'}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="card p-5 md:p-6 space-y-4 lg:col-span-3">
            <div className="flex items-center gap-2">
              <MessageSquare size={18} style={{ color: 'var(--subj-text)' }} />
              <h2 className="text-base font-extrabold" style={{ color: 'var(--text)' }}>
                მოგვწერე შენიშვნა, შეთავაზება ან ახალი მასალა
              </h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(Object.keys(topicLabels) as Array<keyof typeof topicLabels>).map((key) => {
                const active = feedbackTopic === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFeedbackTopic(key)}
                    className="ep-btn !py-2 !px-2.5 text-xs font-bold justify-center"
                    style={
                      active
                        ? {
                            background: 'var(--subj-soft)',
                            color: 'var(--subj-text)',
                            borderColor: 'var(--subj-accent)',
                          }
                        : undefined
                    }
                  >
                    {topicLabels[key]}
                  </button>
                );
              })}
            </div>

            <textarea
              className="ep-textarea w-full"
              rows={4}
              placeholder="აღწერე შენი კითხვა, იდეა ან ტექნიკური ხარვეზი..."
              value={feedbackMsg}
              onChange={(e) => setFeedbackMsg(e.target.value)}
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold">
                {feedbackSent && (
                  <span className="inline-flex items-center gap-1" style={{ color: 'var(--ok)' }}>
                    <Check size={13} />
                    <span>შეტყობინება წარმატებით გაიგზავნა ავტორთან!</span>
                  </span>
                )}
                {feedbackError && (
                  <span style={{ color: 'var(--bad)' }}>{feedbackError}</span>
                )}
              </div>
              <button
                type="button"
                onClick={handleSendFeedback}
                disabled={sendingFeedback}
                className="ep-btn primary !py-2.5 !px-4 text-xs font-bold inline-flex items-center gap-2 ml-auto"
              >
                {sendingFeedback ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                <span>შეტყობინების გაგზავნა</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
