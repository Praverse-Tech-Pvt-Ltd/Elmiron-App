/**
 * Every shared component.
 *
 * `apps/field` defines none of its own — an ESLint rule in the repo root fails the
 * build if it imports a visual primitive from `react-native` directly. The console
 * consumes this package from FE-W6 and a second app later, and extracting
 * components after those exist is a rewrite of every screen.
 *
 * Two properties worth keeping:
 * - **Nothing here knows about routing.** Components take `onPress`; the caller
 *   decides what that means. `expo-router` and Next.js disagree about navigation
 *   and this package has to work under both.
 * - **Every pressable has a press state.** A mobile control that does not respond
 *   to touch reads as a broken app on a slow connection.
 *
 * Imports here are extensionless, unlike the rest of the repo. This package is
 * resolved by Metro, which does not perform the `.js` → `.tsx` substitution that
 * TypeScript's NodeNext resolution does.
 */

export { AiAllowanceNotice, sampleFiguresNote } from './AiAllowanceNotice';
export type { AiAllowanceNoticeProps, AiAllowanceState } from './AiAllowanceNotice';
export { AssistantScreen, sampleReplyLabel } from './AssistantScreen';
export type { AssistantNotice, AssistantScreenProps, AssistantTurn } from './AssistantScreen';
export {
  PracticeAnalysisScreen,
  practiceAiNote,
  practiceVisibilityNote,
} from './PracticeAnalysisScreen';
export type {
  PracticeAnalysisScreenProps,
  PracticeDimensionRow,
  PracticeFindingRow,
  PracticeModuleRow,
} from './PracticeAnalysisScreen';
export { PracticeHomeScreen, samplePracticeNote } from './PracticeHomeScreen';
export type {
  PracticeHomeScreenProps,
  PracticeScenarioRow,
  PracticeSessionRow,
} from './PracticeHomeScreen';
export { PracticeSessionScreen } from './PracticeSessionScreen';
export type {
  PracticeNotice,
  PracticeSessionScreenProps,
  PracticeTurnRow,
  PracticeVoice,
  PracticeVoicePause,
  PracticeVoicePhase,
} from './PracticeSessionScreen';
export { AnalysisReplyScreen } from './AnalysisReplyScreen';
export type { AnalysisReplyScreenProps } from './AnalysisReplyScreen';
export { AnalysisScreen } from './AnalysisScreen';
export type { AnalysisFinding, AnalysisScreenProps } from './AnalysisScreen';
export {
  AppearanceProvider,
  THEME_PREFERENCES,
  ThemeContext,
  ThemeProvider,
  isThemePreference,
  makeStyles,
  resolveScheme,
  themeStore,
  useColorSchemeName,
  useTheme,
  useThemePreference,
} from './theme';
export type { ThemePreference, ThemeStore, ThemedStyles } from './theme';
export { Banner } from './Banner';
export { BrandLine } from './BrandLine';
export type { BrandLineProps } from './BrandLine';
export type { BannerAction, BannerProps, BannerTone } from './Banner';
export { BeatPlanScreen } from './BeatPlanScreen';
export type { BeatPlanScreenProps, BeatPlanStop } from './BeatPlanScreen';
export { BottomSheet } from './BottomSheet';
export type { BottomSheetProps } from './BottomSheet';
export { ChoiceSheet } from './ChoiceSheet';
export type { ChoiceOption, ChoiceSheetProps } from './ChoiceSheet';
export { Button } from './Button';
export type { ButtonProps, ButtonVariant } from './Button';
export { PendingSyncSection } from './PendingSyncSection';
export { TutorPanel } from './TutorPanel';
export type { TutorPanelProps, TutorView } from './TutorPanel';
export type { PendingSyncItem, PendingSyncSectionProps } from './PendingSyncSection';
export { ProductQaScreen } from './ProductQaScreen';
export type { ProductQaScreenProps, ProductQaView } from './ProductQaScreen';
export { CourseScreen, LearningListScreen, LessonScreen } from './LearningScreens';
export type { CourseView, LearningListView, LessonView, QuizEntry } from './LearningScreens';
export { QuizScreen } from './QuizScreens';
export type { QuizLessonLink, QuizOptionState, QuizOptionView, QuizView } from './QuizScreens';
export { LessonFigure } from './LessonFigure';
export { LessonVideoFrame } from './LessonVideoFrame';
export type { LessonVideoFrameView } from './LessonVideoFrame';
export { AdverseEventScreen } from './AdverseEventScreen';
export type { AdverseEventScreenProps } from './AdverseEventScreen';
export { CallReportScreen } from './CallReportScreen';
export type { CallReportScreenProps } from './CallReportScreen';
export { Card } from './Card';
export type { CardProps, CardTone } from './Card';
export { CitationSpan } from './CitationSpan';
export { CoachingFeedScreen } from './CoachingFeedScreen';
export type {
  CoachingFeedRow,
  CoachingFeedScreenProps,
  CoachingFinding,
  CoachingTrendPoint,
} from './CoachingFeedScreen';
export { ConsentScreen } from './ConsentScreen';
export type {
  ConsentAnswer,
  ConsentFact,
  ConsentLanguageOption,
  ConsentScreenProps,
  ConsentVariant,
} from './ConsentScreen';
export { ConsentDetailsScreen } from './ConsentDetailsScreen';
export type { ConsentDetailItem, ConsentDetailsScreenProps } from './ConsentDetailsScreen';
export { DayEndScreen } from './DayEndScreen';
export type { DayEndScreenProps, DayEndWorkDay } from './DayEndScreen';
export type { CitationSpanProps } from './CitationSpan';
export { DoctorListScreen } from './DoctorListScreen';
export { DoctorProfileScreen } from './DoctorProfileScreen';
export type { DoctorProfileScreenProps, DoctorProfileVisitRow } from './DoctorProfileScreen';
export type { DoctorListRow, DoctorListScreenProps } from './DoctorListScreen';
export { FindingCard } from './FindingCard';
export type { FindingCardProps, FindingKind } from './FindingCard';
export { IconButton } from './IconButton';
export type { IconButtonProps } from './IconButton';
export { ListItem } from './ListItem';
export type { ListItemProps } from './ListItem';
export { OverrideControl } from './OverrideControl';
export type { OverrideControlProps, OverrideDecision } from './OverrideControl';
export { RecordingIndicator } from './RecordingIndicator';
export type { RecordingIndicatorProps, RecordingState } from './RecordingIndicator';
export { Select } from './Select';
export { SettingsScreen } from './SettingsScreen';
export { SwitchRow } from './SwitchRow';
export type { SwitchRowProps } from './SwitchRow';
export { DataSettingsScreen, warnOverTitle, wifiOnlyTitle } from './DataSettingsScreen';
export type { DataSettingKey, DataSettingsScreenProps } from './DataSettingsScreen';
export type { SettingRow, SettingState, SettingsScreenProps } from './SettingsScreen';
export type { SelectOption, SelectProps } from './Select';
export { StatusGlyph, statusColors, statusFills } from './StatusGlyph';
export type { StatusGlyphProps, StatusKind } from './StatusGlyph';
export { SyncQueueIndicator } from './SyncQueueIndicator';
export type { SyncQueueIndicatorProps, SyncQueueState } from './SyncQueueIndicator';
export { TOAST_DURATION_MS, Toast } from './Toast';
export type { ToastAction, ToastProps } from './Toast';
export {
  BodyText,
  Display,
  Eyebrow,
  Figure,
  Heading,
  Label,
  MAX_FONT_SCALE,
  Secondary,
  Statement,
  TapLabel,
  Title,
} from './Text';
export { Badge } from './Badge';
export type { BadgeProps, BadgeTone } from './Badge';
export type { TextProps } from './Text';
export { ListRow } from './ListRow';
export type { ListRowProps } from './ListRow';
export { ListGroup } from './ListGroup';
export type { ListGroupProps } from './ListGroup';
export { FloatingTabBar } from './FloatingTabBar';
export type { FloatingTabBarProps, FloatingTabRoute } from './FloatingTabBar';
export { Icon, ICON_NAMES } from './Icon';
export type { IconName, IconProps } from './Icon';
export { IconTile } from './IconTile';
export type { IconTileProps } from './IconTile';
export { Avatar, initialsOf } from './Avatar';
export type { AvatarProps } from './Avatar';
export { ContourMotif } from './ContourMotif';
export type { ContourMotifProps } from './ContourMotif';
export { MileageScreen } from './MileageScreen';
export type { MileageDayRow, MileageScreenProps } from './MileageScreen';
export { NoticeText } from './NoticeText';
export type { NoticeTextBlock, NoticeTextProps } from './NoticeText';
export { OemBatteryScreen } from './OemBatteryScreen';
export type { OemBatteryScreenProps } from './OemBatteryScreen';
export { PrimaryButton } from './PrimaryButton';
export { LONG_RETRY_AFTER_ATTEMPTS, QueueScreen, entityWords, rowStateFor } from './QueueScreen';
export type {
  QueueRowState,
  QueueScreenItem,
  QueueScreenProps,
  QueueScreenRejection,
} from './QueueScreen';
export type { PrimaryButtonProps } from './PrimaryButton';
export { SamplesScreen } from './SamplesScreen';
export type {
  SampleLine,
  SampleLineKind,
  SampleLinePatch,
  SamplesCap,
  SamplesScreenProps,
} from './SamplesScreen';
export { Screen } from './Screen';
export { SetupStepList } from './SetupStepList';
export type { SetupStepListProps, SetupStepView } from './SetupStepList';
export type { ScreenProps } from './Screen';
export { Spinner } from './Spinner';
export { Stepper } from './Stepper';
export type { StepperProps } from './Stepper';
export type { SpinnerProps } from './Spinner';
export { TopInset } from './TopInset';
export type { TopInsetProps } from './TopInset';
export { TransparencyScreen } from './TransparencyScreen';
export type {
  TransparencyEntry,
  TransparencyScreenProps,
  TransparencyState,
} from './TransparencyScreen';
export { VisitScreen } from './VisitScreen';
export { VoiceNoteScreen } from './VoiceNoteScreen';
export type { VoiceNoteScreenProps } from './VoiceNoteScreen';
export type { VisitScreenProps } from './VisitScreen';
export { TodayScreen } from './TodayScreen';
export type { TodayNextVisit, TodayScreenProps } from './TodayScreen';
export { TabBarIcon, TabBarLabel, TabIcon } from './TabIcon';
export { EmptyState } from './EmptyState';
export type { EmptyStateKind, EmptyStateProps } from './EmptyState';
export { FadeIn } from './FadeIn';
export type { FadeInProps } from './FadeIn';
export { MAX_SEGMENTS, ProgressSegments } from './ProgressSegments';
export type { ProgressSegmentsProps } from './ProgressSegments';
export { Skeleton, SkeletonCard, SkeletonGroup, SkeletonRows } from './Skeleton';
export type { SkeletonProps } from './Skeleton';
export { elevationStyle } from './depth';
export type { ElevationName } from './depth';
export { ReduceMotionContext, useEntrance, usePulse, useReduceMotion } from './motion';
export type { EntranceOptions } from './motion';
export type { TabBarLabelProps, TabIconName, TabIconProps } from './TabIcon';
export { TextField } from './TextField';
export type { TextFieldProps } from './TextField';
// `FE-W192`. Sign-in's password, with "Show password".
export { PasswordField } from './PasswordField';
export type { PasswordFieldProps } from './PasswordField';
// `FE-W140`. The string catalogue; also published alone as `@fieldforce/ui/i18n` for node-side code.
export * from './i18n';
