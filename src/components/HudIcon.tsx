import React from 'react';
import {
  Anchor,
  Atom,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Bookmark,
  Bot,
  Calculator,
  CalendarDays,
  CheckCircle2,
  Clock,
  Compass,
  Cpu,
  Crown,
  Database,
  Dna,
  FileText,
  Film,
  Flame,
  FlaskConical,
  FolderOpen,
  Gem,
  Globe,
  GraduationCap,
  Handshake,
  Headphones,
  Landmark,
  Languages,
  Layers,
  Link2,
  Mail,
  Megaphone,
  MessageSquare,
  Microscope,
  Network,
  Package,
  Palette,
  Play,
  Rocket,
  Scale,
  Shield,
  Sigma,
  Sparkles,
  Star,
  Swords,
  Tag,
  Target,
  Timer,
  Trees,
  Trophy,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';

interface HudIconProps {
  icon?: string;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}

export const HudIcon: React.FC<HudIconProps> = ({
  icon = '',
  size = 15,
  className = 'shrink-0',
  style,
}) => {
  const raw = (icon || '').trim();

  if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('data:image/')) {
    return (
      <img
        src={raw}
        alt=""
        style={{ width: size, height: size, objectFit: 'cover', borderRadius: 4, ...style }}
        className={className}
        referrerPolicy="no-referrer"
      />
    );
  }

  const p = { size, strokeWidth: 2, className, style };

  switch (raw) {
    case '▶':
    case '▶️':
    case 'play':
      return <Play {...p} />;
    case '⏱️':
    case '⏱':
    case '⏰':
    case 'timer':
    case 'exam':
      return <Timer {...p} />;
    case '⚡':
    case 'zap':
    case 'smart':
      return <Zap {...p} />;
    case '🗂️':
    case '🗂':
    case '🃏':
    case 'flashcards':
      return <Layers {...p} />;
    case '⚔️':
    case '⚔':
    case '🥊':
    case 'duel':
      return <Swords {...p} />;
    case '🎯':
    case 'wellness':
    case 'target':
      return <Target {...p} />;
    case '🤖':
    case 'ai':
      return <Bot {...p} />;
    case '📦':
    case 'share':
      return <Package {...p} />;
    case '⚓':
    case 'bssa':
    case 'maritime':
      return <Anchor {...p} />;
    case '⚛️':
    case '⚛':
    case 'physics':
      return <Atom {...p} />;
    case '📐':
    case '📏':
    case '🔢':
    case 'math':
    case 'formulas':
      return <Sigma {...p} />;
    case '🧮':
    case 'calc':
      return <Calculator {...p} />;
    case '🧪':
    case '⚗️':
    case 'chemistry':
      return <FlaskConical {...p} />;
    case '🧬':
    case '🌿':
    case 'biology':
      return <Dna {...p} />;
    case '🔬':
    case 'microscope':
      return <Microscope {...p} />;
    case '🌍':
    case '🌎':
    case 'geography':
    case 'globe':
      return <Globe {...p} />;
    case '🏛️':
    case '📜':
    case 'history':
    case 'landmark':
      return <Landmark {...p} />;
    case '⚖️':
    case '⚖':
    case 'civics':
    case 'scale':
      return <Scale {...p} />;
    case '💻':
    case '🖥️':
    case 'it':
    case 'cpu':
      return <Cpu {...p} />;
    case '🇬🇧':
    case '🗣️':
    case 'english':
    case 'languages':
      return <Languages {...p} />;
    case '🇬🇪':
    case '✍️':
    case '🎓':
    case 'georgian':
    case 'graduation':
      return <GraduationCap {...p} />;
    case '📁':
    case '📂':
    case 'personal':
    case 'folder':
      return <FolderOpen {...p} />;
    case '🧭':
    case 'compass':
      return <Compass {...p} />;
    case '🔗':
    case 'link':
      return <Link2 {...p} />;
    case '📄':
    case '📝':
    case '🖋️':
    case 'file':
      return <FileText {...p} />;
    case '👑':
    case 'crown':
      return <Crown {...p} />;
    case '💎':
    case 'gem':
      return <Gem {...p} />;
    case '🦅':
    case '🏆':
    case '🥇':
    case '💯':
    case 'trophy':
      return <Trophy {...p} />;
    case '🎖️':
    case 'award':
      return <Award {...p} />;
    case '🔥':
    case '🌋':
    case '💥':
    case 'flame':
      return <Flame {...p} />;
    case '🗓️':
    case '📅':
    case '🗓':
    case 'calendar':
      return <CalendarDays {...p} />;
    case '🛡️':
    case 'shield':
      return <Shield {...p} />;
    case '🚀':
    case '🏃':
    case 'rocket':
      return <Rocket {...p} />;
    case '📈':
    case '📊':
    case 'chart':
      return <BarChart3 {...p} />;
    case '✨':
    case '🌟':
    case 'sparkles':
      return <Sparkles {...p} />;
    case '⭐':
    case 'star':
      return <Star {...p} />;
    case '🌳':
      return <Trees {...p} />;
    case '🛠️':
    case 'wrench':
      return <Wrench {...p} />;
    case '🤝':
      return <Handshake {...p} />;
    case '👥':
    case 'users':
      return <Users {...p} />;
    case '✉️':
    case 'mail':
      return <Mail {...p} />;
    case '💬':
    case 'message':
      return <MessageSquare {...p} />;
    case '📼':
    case '🎬':
    case 'film':
      return <Film {...p} />;
    case '🗄️':
    case 'database':
      return <Database {...p} />;
    case '🏷️':
    case 'tag':
      return <Tag {...p} />;
    case '🔖':
    case 'bookmark':
      return <Bookmark {...p} />;
    case '🕸️':
    case '🗺️':
    case 'network':
      return <Network {...p} />;
    case '🎧':
    case 'headphones':
      return <Headphones {...p} />;
    case '📢':
    case 'megaphone':
      return <Megaphone {...p} />;
    case '🎨':
    case 'palette':
      return <Palette {...p} />;
    case '🔔':
    case 'bell':
      return <Bell {...p} />;
    case '⏰':
    case 'clock':
      return <Clock {...p} />;
    case '✅':
    case 'check':
      return <CheckCircle2 {...p} />;
    case '📘':
    case '📗':
    case '📕':
    case '📙':
    case '📚':
    case '📖':
    case '':
    default:
      return <BookOpen {...p} />;
  }
};
