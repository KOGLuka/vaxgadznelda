import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  MapPin,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  GEORGIAN_UNIVERSITIES,
  getAllRequiredSubjectsList,
  getFacultyCurriculumYears,
  type UniversityFaculty,
  type UniversityInfo,
} from '../data/universities';
import type {
  UniversityCatalogPatch,
  UniversityCurriculumYear,
  UserControlRecord,
  UserProfile,
} from '../types';
import { CommentsSection } from './CommentsSection';

interface UniversitiesViewProps {
  sb: SupabaseClient | null;
  clientUid: string;
  profile: UserProfile;
  isAdmin?: boolean;
  myControlStatus?: UserControlRecord | null;
  universities?: UniversityInfo[];
  universityCatalog?: UniversityCatalogPatch;
  onSaveUniversityCatalog?: (patch: UniversityCatalogPatch) => void;
  onSelectUniversityFaculty: (uni: UniversityInfo, faculty: UniversityFaculty) => Promise<void> | void;
  onOpenFriends?: () => void;
}

const BUILTIN_UNI_IDS = new Set(GEORGIAN_UNIVERSITIES.map((u) => u.id));

function parseListInput(raw: string): string[] {
  return raw
    .split(/[\n,;]+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

function serializeListInput(items: string[] | undefined): string {
  return (items || []).join(', ');
}

export const UniversitiesView: React.FC<UniversitiesViewProps> = ({
  sb,
  clientUid,
  profile,
  isAdmin = false,
  myControlStatus,
  universities = GEORGIAN_UNIVERSITIES,
  universityCatalog,
  onSaveUniversityCatalog,
  onSelectUniversityFaculty,
  onOpenFriends,
}) => {
  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'სახელმწიფო' | 'კერძო'>('all');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [openCurriculumFacIds, setOpenCurriculumFacIds] = useState<Record<string, boolean>>({});
  const [commentThreadUniId, setCommentThreadUniId] = useState<string>('general');
  const [showComments, setShowComments] = useState(false);
  const [savedToast, setSavedToast] = useState('');

  // Developer CRUD state
  const [confirmDeleteUniId, setConfirmDeleteUniId] = useState<string | null>(null);
  const [confirmDeleteFacKey, setConfirmDeleteFacKey] = useState<string | null>(null);

  // University Modal Form
  const [uniModalOpen, setUniModalOpen] = useState(false);
  const [editingUniId, setEditingUniId] = useState<string | null>(null);
  const [uniName, setUniName] = useState('');
  const [uniShortName, setUniShortName] = useState('');
  const [uniCity, setUniCity] = useState('თბილისი');
  const [uniType, setUniType] = useState<'სახელმწიფო' | 'კერძო'>('სახელმწიფო');
  const [uniNaecCode, setUniNaecCode] = useState('');
  const [uniWebsite, setUniWebsite] = useState('');
  const [uniDescription, setUniDescription] = useState('');

  // Faculty & 4-Year Curriculum Modal Form
  const [facModalUniId, setFacModalUniId] = useState<string | null>(null);
  const [editingFacId, setEditingFacId] = useState<string | null>(null);
  const [facName, setFacName] = useState('');
  const [facDegree, setFacDegree] = useState<'ბაკალავრიატი' | 'ერთსაფეხურიანი' | 'მაგისტრატურა'>('ბაკალავრიატი');
  const [facPlaces, setFacPlaces] = useState('120');
  const [facTuition, setFacTuition] = useState('2250');
  const [facMandatory, setFacMandatory] = useState('ქართული ენა და ლიტერატურა, უცხო ენა');
  const [facElective, setFacElective] = useState('მათემატიკა, ფიზიკა');
  const [facNotes, setFacNotes] = useState('');
  const [currYear1, setCurrYear1] = useState('');
  const [currYear2, setCurrYear2] = useState('');
  const [currYear3, setCurrYear3] = useState('');
  const [currYear4, setCurrYear4] = useState('');

  const allCities = useMemo(() => {
    const set = new Set<string>();
    universities.forEach((u) => set.add(u.city));
    return Array.from(set);
  }, [universities]);

  const allSubjects = useMemo(
    () => getAllRequiredSubjectsList(universityCatalog),
    [universityCatalog]
  );

  const globalTotals = useMemo(() => {
    let faculties = 0;
    let places = 0;
    universities.forEach((u) => {
      faculties += u.faculties.length;
      u.faculties.forEach((f) => {
        places += f.places;
      });
    });
    return {
      universities: universities.length,
      faculties,
      places,
    };
  }, [universities]);

  const filteredUniversities = useMemo(() => {
    const q = search.trim().toLowerCase();
    return universities
      .map((u) => {
        if (cityFilter !== 'all' && u.city !== cityFilter) return null;
        if (typeFilter !== 'all' && u.type !== typeFilter) return null;

        const uniMatchesSearch =
          !q ||
          u.name.toLowerCase().includes(q) ||
          u.shortName.toLowerCase().includes(q) ||
          u.city.toLowerCase().includes(q) ||
          u.naecCode.toLowerCase().includes(q);

        const matchingFaculties = u.faculties.filter((f) => {
          const subjMatch =
            subjectFilter === 'all' ||
            f.mandatorySubjects.includes(subjectFilter) ||
            f.electiveSubjects.includes(subjectFilter);
          if (!subjMatch) return false;
          if (!q || uniMatchesSearch) return true;
          const years = getFacultyCurriculumYears(f);
          return (
            f.name.toLowerCase().includes(q) ||
            f.mandatorySubjects.some((s) => s.toLowerCase().includes(q)) ||
            f.electiveSubjects.some((s) => s.toLowerCase().includes(q)) ||
            years.some((yr) => yr.subjects.some((s) => s.toLowerCase().includes(q)))
          );
        });

        if (u.faculties.length > 0 && matchingFaculties.length === 0) return null;
        if (u.faculties.length === 0 && !uniMatchesSearch) return null;
        return {
          ...u,
          faculties: matchingFaculties,
        };
      })
      .filter((x): x is UniversityInfo => x !== null);
  }, [universities, search, cityFilter, typeFilter, subjectFilter]);

  const showNotice = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(''), 4000);
  };

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleCurriculum = (facKey: string) => {
    setOpenCurriculumFacIds((prev) => ({ ...prev, [facKey]: !prev[facKey] }));
  };

  const handleChoose = async (uni: UniversityInfo, fac: UniversityFaculty) => {
    await onSelectUniversityFaculty(uni, fac);
    showNotice(`არჩეულია: ${uni.shortName} · ${fac.name}`);
  };

  // Catalog mutator helper
  const applyCatalogUpdate = (
    updater: (prev: UniversityCatalogPatch) => UniversityCatalogPatch
  ) => {
    if (!onSaveUniversityCatalog) return;
    const base: UniversityCatalogPatch = {
      custom: [...(universityCatalog?.custom || [])],
      overrides: { ...(universityCatalog?.overrides || {}) },
      deletedIds: [...(universityCatalog?.deletedIds || [])],
    };
    onSaveUniversityCatalog(updater(base));
  };

  const saveUniversityRecord = (updatedUni: UniversityInfo, isNew: boolean) => {
    applyCatalogUpdate((patch) => {
      if (isNew || !BUILTIN_UNI_IDS.has(updatedUni.id)) {
        const exists = (patch.custom || []).some((u) => u.id === updatedUni.id);
        patch.custom = exists
          ? (patch.custom || []).map((u) => (u.id === updatedUni.id ? updatedUni : u))
          : [updatedUni, ...(patch.custom || [])];
      } else {
        patch.overrides = { ...(patch.overrides || {}), [updatedUni.id]: updatedUni };
      }
      return patch;
    });
  };

  const openAddUniversityModal = () => {
    setEditingUniId(null);
    setUniName('');
    setUniShortName('');
    setUniCity('თბილისი');
    setUniType('სახელმწიფო');
    setUniNaecCode('');
    setUniWebsite('');
    setUniDescription('');
    setUniModalOpen(true);
  };

  const openEditUniversityModal = (uni: UniversityInfo) => {
    setEditingUniId(uni.id);
    setUniName(uni.name);
    setUniShortName(uni.shortName);
    setUniCity(uni.city);
    setUniType(uni.type);
    setUniNaecCode(uni.naecCode);
    setUniWebsite(uni.website || '');
    setUniDescription(uni.description);
    setUniModalOpen(true);
  };

  const handleSaveUniversitySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = uniName.trim();
    if (!cleanName) return;
    const existing = editingUniId ? universities.find((u) => u.id === editingUniId) : null;
    const id = existing ? existing.id : `uni_${Date.now()}`;
    const record: UniversityInfo = {
      id,
      name: cleanName,
      shortName: uniShortName.trim() || cleanName.slice(0, 18),
      city: uniCity.trim() || 'თბილისი',
      type: uniType,
      naecCode: uniNaecCode.trim() || '000',
      website: uniWebsite.trim() || undefined,
      description: uniDescription.trim() || 'აკრედიტებული უმაღლესი სასწავლო პროგრამა.',
      faculties: existing?.faculties || [],
    };
    saveUniversityRecord(record, !existing);
    setExpandedIds((prev) => ({ ...prev, [id]: true }));
    setUniModalOpen(false);
    showNotice(existing ? 'უნივერსიტეტი განახლდა და სინქრონიზდა' : 'ახალი უნივერსიტეტი დაემატა');
  };

  const handleDeleteUniversity = (uniId: string) => {
    applyCatalogUpdate((patch) => {
      if (BUILTIN_UNI_IDS.has(uniId)) {
        const del = new Set(patch.deletedIds || []);
        del.add(uniId);
        patch.deletedIds = Array.from(del);
      } else {
        patch.custom = (patch.custom || []).filter((u) => u.id !== uniId);
      }
      if (patch.overrides?.[uniId]) {
        const nextOv = { ...patch.overrides };
        delete nextOv[uniId];
        patch.overrides = nextOv;
      }
      return patch;
    });
    setConfirmDeleteUniId(null);
    showNotice('უნივერსიტეტი წაიშალა');
  };

  const openAddFacultyModal = (uniId: string) => {
    setFacModalUniId(uniId);
    setEditingFacId(null);
    setFacName('');
    setFacDegree('ბაკალავრიატი');
    setFacPlaces('120');
    setFacTuition('2250');
    setFacMandatory('ქართული ენა და ლიტერატურა, უცხო ენა');
    setFacElective('მათემატიკა');
    setFacNotes('');
    setCurrYear1('აკადემიური წერა, უცხო ენა I, დარგის შესავალი');
    setCurrYear2('პროფილური კურსი I, სტატისტიკა და ანალიზი');
    setCurrYear3('პროფილური კურსი II, კვლევის მეთოდოლოგია');
    setCurrYear4('საწარმოო პრაქტიკა, საბაკალავრო ნაშრომი');
  };

  const openEditFacultyModal = (uniId: string, fac: UniversityFaculty) => {
    const years = getFacultyCurriculumYears(fac);
    setFacModalUniId(uniId);
    setEditingFacId(fac.id);
    setFacName(fac.name);
    setFacDegree(fac.degree);
    setFacPlaces(String(fac.places));
    setFacTuition(String(fac.tuitionGel));
    setFacMandatory(serializeListInput(fac.mandatorySubjects));
    setFacElective(serializeListInput(fac.electiveSubjects));
    setFacNotes(fac.notes || '');
    setCurrYear1(serializeListInput(years.find((y) => y.year === 1)?.subjects));
    setCurrYear2(serializeListInput(years.find((y) => y.year === 2)?.subjects));
    setCurrYear3(serializeListInput(years.find((y) => y.year === 3)?.subjects));
    setCurrYear4(serializeListInput(years.find((y) => y.year === 4)?.subjects));
  };

  const handleSaveFacultySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!facModalUniId) return;
    const targetUni = universities.find((u) => u.id === facModalUniId);
    if (!targetUni) return;
    const cleanName = facName.trim();
    if (!cleanName) return;

    const curriculumYears: UniversityCurriculumYear[] = [
      { year: 1, subjects: parseListInput(currYear1) },
      { year: 2, subjects: parseListInput(currYear2) },
      { year: 3, subjects: parseListInput(currYear3) },
      { year: 4, subjects: parseListInput(currYear4) },
    ];

    const facId = editingFacId || `${targetUni.id}-fac-${Date.now()}`;
    const newFac: UniversityFaculty = {
      id: facId,
      name: cleanName,
      degree: facDegree,
      places: Math.max(0, parseInt(facPlaces, 10) || 0),
      tuitionGel: Math.max(0, parseInt(facTuition, 10) || 0),
      mandatorySubjects: parseListInput(facMandatory),
      electiveSubjects: parseListInput(facElective),
      notes: facNotes.trim() || undefined,
      curriculumYears,
    };

    const exists = targetUni.faculties.some((f) => f.id === facId);
    const updatedUni: UniversityInfo = {
      ...targetUni,
      faculties: exists
        ? targetUni.faculties.map((f) => (f.id === facId ? newFac : f))
        : [...targetUni.faculties, newFac],
    };

    saveUniversityRecord(updatedUni, false);
    setFacModalUniId(null);
    setOpenCurriculumFacIds((prev) => ({ ...prev, [`${targetUni.id}:${facId}`]: true }));
    showNotice(exists ? 'ფაკულტეტი და სასწავლო პროგრამა განახლდა' : 'ფაკულტეტი დაემატა');
  };

  const handleDeleteFaculty = (uniId: string, facId: string) => {
    const targetUni = universities.find((u) => u.id === uniId);
    if (!targetUni) return;
    const updatedUni: UniversityInfo = {
      ...targetUni,
      faculties: targetUni.faculties.filter((f) => f.id !== facId),
    };
    saveUniversityRecord(updatedUni, false);
    setConfirmDeleteFacKey(null);
    showNotice('ფაკულტეტი წაიშალა');
  };

  const activeCommentThread =
    commentThreadUniId === 'general' ? 'uni:general' : `uni:${commentThreadUniId}`;
  const activeCommentUni = universities.find((u) => u.id === commentThreadUniId);

  return (
    <section className="space-y-4">
      {/* Header & Summary */}
      <div
        className="rounded-2xl p-5 space-y-4"
        style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div
              className="text-xs font-semibold flex items-center gap-1.5"
              style={{ color: 'var(--muted)' }}
            >
              <Building2 size={14} style={{ color: 'var(--subj-accent)' }} />
              <span>საქართველოს აკრედიტებული უმაღლესი სასწავლებლები</span>
            </div>
            <h1 className="m-0 mt-1 text-xl sm:text-2xl font-extrabold">
              უნივერსიტეტები, ფაკულტეტები და 4-წლიანი პროგრამები
            </h1>
            <p className="m-0 mt-1 text-xs sm:text-sm" style={{ color: 'var(--muted)' }}>
              იპოვე სასურველი ფაკულტეტი, შეამოწმე ჩასაბარებელი საგნები, კვოტები და ოთხივე კურსის
              სასწავლო საგნები.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {isAdmin && onSaveUniversityCatalog && (
              <button
                type="button"
                onClick={openAddUniversityModal}
                className="ep-btn primary !py-2 !px-3.5 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus size={15} />
                <span>უნივერსიტეტის დამატება</span>
              </button>
            )}
            {onOpenFriends && (
              <button
                type="button"
                onClick={onOpenFriends}
                className="ep-btn !py-2 !px-3.5 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Users size={15} />
                <span>ჩემი ფაკულტეტელები</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div
            className="rounded-xl p-3"
            style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
          >
            <div className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
              უნივერსიტეტი
            </div>
            <div className="text-lg font-extrabold tabular-nums mt-0.5">
              {globalTotals.universities}
            </div>
          </div>
          <div
            className="rounded-xl p-3"
            style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
          >
            <div className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
              ფაკულტეტი / პროგრამა
            </div>
            <div className="text-lg font-extrabold tabular-nums mt-0.5">
              {globalTotals.faculties}
            </div>
          </div>
          <div
            className="rounded-xl p-3"
            style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
          >
            <div className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
              ჯამური მისაღები ადგილი
            </div>
            <div
              className="text-lg font-extrabold tabular-nums mt-0.5"
              style={{ color: 'var(--subj-text)' }}
            >
              {globalTotals.places.toLocaleString('en-US')}
            </div>
          </div>
          <div
            className="rounded-xl p-3"
            style={{
              background: profile.facultyName ? 'var(--subj-soft)' : 'var(--card-2)',
              border: `1px solid ${profile.facultyName ? 'var(--subj-accent)' : 'var(--border)'}`,
            }}
          >
            <div className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
              შენი არჩეული ფაკულტეტი
            </div>
            <div className="text-xs font-extrabold truncate mt-1">
              {profile.facultyName || 'ჯერ არ არის მონიშნული'}
            </div>
            {profile.universityName && (
              <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                {profile.universityName}
              </div>
            )}
          </div>
        </div>

        {savedToast && (
          <div
            className="rounded-xl px-3.5 py-2 text-xs font-bold flex items-center gap-2"
            style={{
              background: 'var(--subj-soft)',
              border: '1px solid var(--subj-accent)',
              color: 'var(--subj-text)',
            }}
          >
            <CheckCircle2 size={15} />
            <span>{savedToast}</span>
          </div>
        )}

        {/* Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="relative">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--muted)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ძებნა უნივერსიტეტით, ფაკულტეტით, საგნით..."
              className="ep-input w-full !pl-8 text-xs min-h-[40px]"
            />
          </div>

          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="ep-select w-full text-xs min-h-[40px]"
          >
            <option value="all">ყველა ქალაქი</option>
            {allCities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | 'სახელმწიფო' | 'კერძო')}
            className="ep-select w-full text-xs min-h-[40px]"
          >
            <option value="all">ყველა ტიპი (სახელმწიფო / კერძო)</option>
            <option value="სახელმწიფო">სახელმწიფო უნივერსიტეტი</option>
            <option value="კერძო">კერძო უნივერსიტეტი</option>
          </select>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="ep-select w-full text-xs min-h-[40px]"
          >
            <option value="all">ყველა ჩასაბარებელი საგანი</option>
            {allSubjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* University List */}
      {filteredUniversities.length === 0 ? (
        <div
          className="rounded-2xl p-8 text-center text-sm"
          style={{
            background: 'var(--card)',
            border: '1px dashed var(--border)',
            color: 'var(--muted)',
          }}
        >
          არჩეული ფილტრებით უნივერსიტეტი ან ფაკულტეტი ვერ მოიძებნა.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredUniversities.map((uni) => {
            const isExpanded =
              Boolean(expandedIds[uni.id]) ||
              Boolean(search.trim()) ||
              subjectFilter !== 'all';
            const totalPlaces = uni.faculties.reduce((sum, f) => sum + f.places, 0);
            const isMyUni = profile.universityId === uni.id;

            return (
              <div
                key={uni.id}
                className="rounded-2xl overflow-hidden"
                style={{
                  background: 'var(--card)',
                  border: `1px solid ${isMyUni ? 'var(--subj-accent)' : 'var(--border)'}`,
                }}
              >
                <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleExpanded(uni.id)}
                    className="flex-1 min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer space-y-1"
                    style={{ color: 'var(--text)' }}
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <GraduationCap size={17} style={{ color: 'var(--subj-accent)' }} />
                      <h2 className="m-0 text-sm sm:text-base font-extrabold">
                        {uni.name} ({uni.shortName})
                      </h2>
                      {isMyUni && (
                        <span className="text-xs font-extrabold" style={{ color: 'var(--subj-text)' }}>
                          · შენი უნივერსიტეტი
                        </span>
                      )}
                    </div>
                    <div
                      className="text-xs flex flex-wrap items-center gap-2"
                      style={{ color: 'var(--muted)' }}
                    >
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={12} />
                        {uni.city}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{uni.type}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">NAEC #{uni.naecCode}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums font-semibold">
                        {uni.faculties.length} ფაკულტეტი
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums font-bold" style={{ color: 'var(--subj-text)' }}>
                        {totalPlaces.toLocaleString('en-US')} მისაღები ადგილი
                      </span>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                    {isAdmin && onSaveUniversityCatalog && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditUniversityModal(uni)}
                          className="ep-btn !py-1.5 !px-2.5 text-xs inline-flex items-center gap-1"
                          title="უნივერსიტეტის რედაქტირება"
                        >
                          <Pencil size={12} />
                          <span>შეცვლა</span>
                        </button>
                        {confirmDeleteUniId === uni.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteUniversity(uni.id)}
                              className="ep-btn danger-btn !py-1.5 !px-2.5 text-xs"
                            >
                              დასტური
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUniId(null)}
                              className="ep-btn !py-1.5 !px-2 text-xs"
                            >
                              არა
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteUniId(uni.id)}
                            className="ep-btn danger-btn !p-1.5 min-h-[32px] min-w-[32px] flex items-center justify-center"
                            title="უნივერსიტეტის წაშლა"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => toggleExpanded(uni.id)}
                      className="ep-btn !py-1.5 !px-2.5 text-xs inline-flex items-center gap-1.5"
                    >
                      <span>{isExpanded ? 'ჩაკეცვა' : 'ფაკულტეტები'}</span>
                      {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="p-4 pt-3 space-y-3" style={{ borderTop: '1px solid var(--border)' }}>
                    <div
                      className="flex items-center justify-between gap-2 flex-wrap text-xs"
                      style={{ color: 'var(--muted)' }}
                    >
                      <p className="m-0">{uni.description}</p>
                      <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                        {isAdmin && onSaveUniversityCatalog && (
                          <button
                            type="button"
                            onClick={() => openAddFacultyModal(uni.id)}
                            className="ep-btn primary !py-1 !px-2.5 text-xs inline-flex items-center gap-1"
                          >
                            <Plus size={12} />
                            <span>ფაკულტეტის დამატება</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setCommentThreadUniId(uni.id);
                            setShowComments(true);
                          }}
                          className="ep-btn !py-1 !px-2.5 text-xs inline-flex items-center gap-1.5"
                        >
                          <MessageSquare size={12} />
                          <span>დისკუსია</span>
                        </button>
                      </div>
                    </div>

                    {uni.faculties.length === 0 ? (
                      <div
                        className="rounded-xl p-4 text-center text-xs"
                        style={{
                          background: 'var(--card-2)',
                          border: '1px dashed var(--border)',
                          color: 'var(--muted)',
                        }}
                      >
                        ამ უნივერსიტეტში ფაკულტეტები ჯერ არ არის დამატებული.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {uni.faculties.map((fac) => {
                          const isSelected =
                            profile.universityId === uni.id &&
                            (profile.facultyId === fac.id || profile.facultyName === fac.name);
                          const facKey = `${uni.id}:${fac.id}`;
                          const currOpen = Boolean(openCurriculumFacIds[facKey]);
                          const curriculumYears = getFacultyCurriculumYears(fac);

                          return (
                            <div
                              key={fac.id}
                              className="rounded-xl p-3.5 flex flex-col justify-between gap-2.5"
                              style={{
                                background: isSelected ? 'var(--subj-soft)' : 'var(--card-2)',
                                border: `1px solid ${
                                  isSelected ? 'var(--subj-accent)' : 'var(--border)'
                                }`,
                              }}
                            >
                              <div className="space-y-1.5">
                                <div className="flex items-start justify-between gap-2">
                                  <h3 className="m-0 text-sm font-extrabold leading-snug">
                                    {fac.name}
                                  </h3>
                                  {isAdmin && onSaveUniversityCatalog && (
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => openEditFacultyModal(uni.id, fac)}
                                        className="ep-btn !p-1 min-w-[28px] min-h-[28px] flex items-center justify-center"
                                        title="ფაკულტეტისა და 4-წლიანი პროგრამის შეცვლა"
                                      >
                                        <Pencil size={12} />
                                      </button>
                                      {confirmDeleteFacKey === facKey ? (
                                        <div className="flex items-center gap-1">
                                          <button
                                            type="button"
                                            onClick={() => handleDeleteFaculty(uni.id, fac.id)}
                                            className="ep-btn danger-btn !py-0.5 !px-1.5 text-[11px]"
                                          >
                                            წაშლა
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setConfirmDeleteFacKey(null)}
                                            className="ep-btn !py-0.5 !px-1.5 text-[11px]"
                                          >
                                            არა
                                          </button>
                                        </div>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteFacKey(facKey)}
                                          className="ep-btn danger-btn !p-1 min-w-[28px] min-h-[28px] flex items-center justify-center"
                                          title="ფაკულტეტის წაშლა"
                                        >
                                          <Trash2 size={12} />
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>

                                <div className="text-xs font-semibold flex flex-wrap items-center gap-2 tabular-nums">
                                  <span style={{ color: 'var(--subj-text)' }}>
                                    მისაღები: {fac.places} ადგილი
                                  </span>
                                  <span aria-hidden="true" style={{ color: 'var(--muted)' }}>
                                    ·
                                  </span>
                                  <span style={{ color: 'var(--muted)' }}>{fac.degree}</span>
                                  <span aria-hidden="true" style={{ color: 'var(--muted)' }}>
                                    ·
                                  </span>
                                  <span style={{ color: 'var(--muted)' }}>
                                    {fac.tuitionGel.toLocaleString('en-US')} ₾/წელი
                                  </span>
                                </div>

                                <div className="text-xs space-y-1 pt-1">
                                  <div>
                                    <span className="font-bold" style={{ color: 'var(--muted)' }}>
                                      სავალდებულო (ეროვნული):{' '}
                                    </span>
                                    <span>{fac.mandatorySubjects.join(', ')}</span>
                                  </div>
                                  {fac.electiveSubjects.length > 0 && (
                                    <div>
                                      <span className="font-bold" style={{ color: 'var(--muted)' }}>
                                        არჩევითი / პროფილური:{' '}
                                      </span>
                                      <span>{fac.electiveSubjects.join(', ')}</span>
                                    </div>
                                  )}
                                  {fac.notes && (
                                    <div className="text-[11px] pt-0.5" style={{ color: 'var(--muted)' }}>
                                      {fac.notes}
                                    </div>
                                  )}
                                </div>

                                {/* 4-Year Faculty Curriculum Accordion */}
                                <div className="pt-1.5">
                                  <button
                                    type="button"
                                    onClick={() => toggleCurriculum(facKey)}
                                    className="ep-btn !py-1 !px-2.5 text-[11px] font-bold inline-flex items-center gap-1.5"
                                  >
                                    <BookOpen size={12} style={{ color: 'var(--subj-accent)' }} />
                                    <span>4-წლიანი სასწავლო პროგრამა (I–IV კურსი)</span>
                                    {currOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                                  </button>

                                  {currOpen && (
                                    <div
                                      className="mt-2 rounded-xl p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2"
                                      style={{
                                        background: 'var(--card)',
                                        border: '1px solid var(--border)',
                                      }}
                                    >
                                      {curriculumYears.map((yr) => (
                                        <div
                                          key={yr.year}
                                          className="rounded-lg p-2 space-y-1"
                                          style={{
                                            background: 'var(--card-2)',
                                            border: '1px solid var(--border)',
                                          }}
                                        >
                                          <div
                                            className="text-[11px] font-extrabold tabular-nums"
                                            style={{ color: 'var(--subj-text)' }}
                                          >
                                            {yr.year} კურსი ({yr.subjects.length} საგანი)
                                          </div>
                                          {yr.subjects.length === 0 ? (
                                            <div
                                              className="text-[11px]"
                                              style={{ color: 'var(--muted)' }}
                                            >
                                              საგნები არ არის მითითებული
                                            </div>
                                          ) : (
                                            <ul className="m-0 pl-3.5 space-y-0.5 text-[11px] leading-snug">
                                              {yr.subjects.map((sub, idx) => (
                                                <li key={idx}>{sub}</li>
                                              ))}
                                            </ul>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center justify-end pt-1">
                                <button
                                  type="button"
                                  onClick={() => handleChoose(uni, fac)}
                                  className={`ep-btn !py-1.5 !px-3 text-xs font-bold inline-flex items-center gap-1.5 ${
                                    isSelected ? 'primary' : ''
                                  }`}
                                >
                                  {isSelected && <CheckCircle2 size={13} />}
                                  <span>
                                    {isSelected
                                      ? 'არჩეულია შენს ფაკულტეტად'
                                      : 'აირჩიე ჩემს ფაკულტეტად'}
                                  </span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Embedded University Comment Session */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setShowComments((v) => !v)}
              className="ep-btn !py-1.5 !px-3 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <MessageSquare size={14} style={{ color: 'var(--subj-accent)' }} />
              <span>
                {showComments ? 'კომენტარების დამალვა' : 'კომენტარების სესიის გახსნა'}
              </span>
            </button>
            <select
              value={commentThreadUniId}
              onChange={(e) => {
                setCommentThreadUniId(e.target.value);
                setShowComments(true);
              }}
              className="ep-select text-xs !py-1.5"
            >
              <option value="general">ზოგადი დისკუსია ჩაბარებაზე და ფაკულტეტებზე</option>
              {universities.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.shortName} — {u.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {showComments && (
          <CommentsSection
            sb={sb}
            clientUid={clientUid}
            profile={profile}
            threadKey={activeCommentThread}
            title={
              activeCommentUni
                ? `კომენტარების სესია — ${activeCommentUni.shortName}`
                : 'კომენტარების სესია — უნივერსიტეტები და ჩაბარება'
            }
            subtitle={
              activeCommentUni
                ? `${activeCommentUni.name} — სტუდენტების გამოცდილება, პროგრამები და კითხვები`
                : 'განიხილე ფაკულტეტები, კონკურსი, გრანტები და საგამოცდო საგნები'
            }
            isAdmin={isAdmin}
            myControlStatus={myControlStatus}
          />
        )}
      </div>

      {/* Add / Edit University Modal */}
      <AnimatePresence>
        {uniModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setUniModalOpen(false)}
            className="fixed inset-0 z-[986] flex items-center justify-center p-4"
            style={{ background: 'rgba(5, 8, 20, 0.82)', backdropFilter: 'blur(6px)' }}
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveUniversitySubmit}
              className="w-full max-w-[500px] max-h-[90dvh] overflow-y-auto nice-scroll rounded-2xl p-5 space-y-3"
              style={{
                background: 'var(--card)',
                color: 'var(--text)',
                border: '1px solid var(--border)',
                borderTop: '3px solid var(--subj-accent)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="m-0 text-base font-extrabold">
                  {editingUniId ? 'უნივერსიტეტის რედაქტირება' : 'ახალი უნივერსიტეტის დამატება'}
                </h2>
                <button
                  type="button"
                  onClick={() => setUniModalOpen(false)}
                  className="ep-btn !p-1.5 min-w-[34px] min-h-[34px]"
                  aria-label="დახურვა"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <label className="block font-bold mb-1" style={{ color: 'var(--muted)' }}>
                    სრული დასახელება *
                  </label>
                  <input
                    type="text"
                    required
                    value={uniName}
                    onChange={(e) => setUniName(e.target.value)}
                    placeholder="მაგ: ქუთაისის საერთაშორისო უნივერსიტეტი"
                    className="ep-input w-full"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-bold mb-1" style={{ color: 'var(--muted)' }}>
                      მოკლე სახელი *
                    </label>
                    <input
                      type="text"
                      value={uniShortName}
                      onChange={(e) => setUniShortName(e.target.value)}
                      placeholder="მაგ: KIU"
                      className="ep-input w-full"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1" style={{ color: 'var(--muted)' }}>
                      ქალაქი
                    </label>
                    <input
                      type="text"
                      value={uniCity}
                      onChange={(e) => setUniCity(e.target.value)}
                      placeholder="თბილისი / ბათუმი / ქუთაისი"
                      className="ep-input w-full"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1" style={{ color: 'var(--muted)' }}>
                      ტიპი
                    </label>
                    <select
                      value={uniType}
                      onChange={(e) => setUniType(e.target.value as 'სახელმწიფო' | 'კერძო')}
                      className="ep-select w-full"
                    >
                      <option value="სახელმწიფო">სახელმწიფო</option>
                      <option value="კერძო">კერძო</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1" style={{ color: 'var(--muted)' }}>
                      NAEC კოდი
                    </label>
                    <input
                      type="text"
                      value={uniNaecCode}
                      onChange={(e) => setUniNaecCode(e.target.value)}
                      placeholder="მაგ: 199"
                      className="ep-input w-full tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold mb-1" style={{ color: 'var(--muted)' }}>
                    ვებსაიტი (არასავალდებულო)
                  </label>
                  <input
                    type="url"
                    value={uniWebsite}
                    onChange={(e) => setUniWebsite(e.target.value)}
                    placeholder="https://..."
                    className="ep-input w-full"
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1" style={{ color: 'var(--muted)' }}>
                    აღწერა
                  </label>
                  <textarea
                    rows={2}
                    value={uniDescription}
                    onChange={(e) => setUniDescription(e.target.value)}
                    placeholder="მოკლე აღწერა უნივერსიტეტზე..."
                    className="ep-textarea w-full"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setUniModalOpen(false)}
                  className="ep-btn text-xs"
                >
                  გაუქმება
                </button>
                <button type="submit" className="ep-btn primary text-xs font-bold">
                  შენახვა
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add / Edit Faculty & 4-Year Curriculum Modal */}
      <AnimatePresence>
        {facModalUniId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setFacModalUniId(null)}
            className="fixed inset-0 z-[986] flex items-center justify-center p-4"
            style={{ background: 'rgba(5, 8, 20, 0.82)', backdropFilter: 'blur(6px)' }}
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveFacultySubmit}
              className="w-full max-w-[620px] max-h-[90dvh] overflow-y-auto nice-scroll rounded-2xl p-5 space-y-3"
              style={{
                background: 'var(--card)',
                color: 'var(--text)',
                border: '1px solid var(--border)',
                borderTop: '3px solid var(--subj-accent)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="m-0 text-base font-extrabold">
                  {editingFacId
                    ? 'ფაკულტეტისა და 4-წლიანი პროგრამის რედაქტირება'
                    : 'ახალი ფაკულტეტის დამატება'}
                </h2>
                <button
                  type="button"
                  onClick={() => setFacModalUniId(null)}
                  className="ep-btn !p-1.5 min-w-[34px] min-h-[34px]"
                  aria-label="დახურვა"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <label className="block font-bold mb-1" style={{ color: 'var(--muted)' }}>
                    ფაკულტეტის / პროგრამის დასახელება *
                  </label>
                  <input
                    type="text"
                    required
                    value={facName}
                    onChange={(e) => setFacName(e.target.value)}
                    placeholder="მაგ: კომპიუტერული მეცნიერება"
                    className="ep-input w-full"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block font-bold mb-1" style={{ color: 'var(--muted)' }}>
                      საფეხური
                    </label>
                    <select
                      value={facDegree}
                      onChange={(e) =>
                        setFacDegree(
                          e.target.value as 'ბაკალავრიატი' | 'ერთსაფეხურიანი' | 'მაგისტრატურა'
                        )
                      }
                      className="ep-select w-full"
                    >
                      <option value="ბაკალავრიატი">ბაკალავრიატი</option>
                      <option value="ერთსაფეხურიანი">ერთსაფეხურიანი</option>
                      <option value="მაგისტრატურა">მაგისტრატურა</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1" style={{ color: 'var(--muted)' }}>
                      მისაღები ადგილები
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={facPlaces}
                      onChange={(e) => setFacPlaces(e.target.value)}
                      className="ep-input w-full tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1" style={{ color: 'var(--muted)' }}>
                      წლიური გადასახადი (₾)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={facTuition}
                      onChange={(e) => setFacTuition(e.target.value)}
                      className="ep-input w-full tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-bold mb-1" style={{ color: 'var(--muted)' }}>
                      სავალდებულო საგნები (მძიმით გამოყოფილი)
                    </label>
                    <input
                      type="text"
                      value={facMandatory}
                      onChange={(e) => setFacMandatory(e.target.value)}
                      className="ep-input w-full"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1" style={{ color: 'var(--muted)' }}>
                      არჩევითი საგნები (მძიმით გამოყოფილი)
                    </label>
                    <input
                      type="text"
                      value={facElective}
                      onChange={(e) => setFacElective(e.target.value)}
                      className="ep-input w-full"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold mb-1" style={{ color: 'var(--muted)' }}>
                    დამატებითი შენიშვნა (არასავალდებულო)
                  </label>
                  <input
                    type="text"
                    value={facNotes}
                    onChange={(e) => setFacNotes(e.target.value)}
                    placeholder="მაგ: STCW აკრედიტაცია, გაცვლითი პროგრამა..."
                    className="ep-input w-full"
                  />
                </div>

                <div
                  className="rounded-xl p-3 space-y-2"
                  style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
                >
                  <div className="font-extrabold flex items-center gap-1.5">
                    <BookOpen size={13} style={{ color: 'var(--subj-accent)' }} />
                    <span>4-წლიანი სასწავლო პროგრამა (საგნები მძიმით ან ახალ ხაზზე)</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold mb-1" style={{ color: 'var(--muted)' }}>
                        I კურსის საგნები
                      </label>
                      <textarea
                        rows={2}
                        value={currYear1}
                        onChange={(e) => setCurrYear1(e.target.value)}
                        className="ep-textarea w-full text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1" style={{ color: 'var(--muted)' }}>
                        II კურსის საგნები
                      </label>
                      <textarea
                        rows={2}
                        value={currYear2}
                        onChange={(e) => setCurrYear2(e.target.value)}
                        className="ep-textarea w-full text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1" style={{ color: 'var(--muted)' }}>
                        III კურსის საგნები
                      </label>
                      <textarea
                        rows={2}
                        value={currYear3}
                        onChange={(e) => setCurrYear3(e.target.value)}
                        className="ep-textarea w-full text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1" style={{ color: 'var(--muted)' }}>
                        IV კურსის საგნები
                      </label>
                      <textarea
                        rows={2}
                        value={currYear4}
                        onChange={(e) => setCurrYear4(e.target.value)}
                        className="ep-textarea w-full text-xs"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setFacModalUniId(null)}
                  className="ep-btn text-xs"
                >
                  გაუქმება
                </button>
                <button type="submit" className="ep-btn primary text-xs font-bold">
                  შენახვა
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
