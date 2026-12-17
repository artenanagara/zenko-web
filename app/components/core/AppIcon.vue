<script setup lang="ts">
import PhArrowClockwise from '@phosphor-icons/vue/dist/icons/PhArrowClockwise.vue'
import PhArrowCounterClockwise from '@phosphor-icons/vue/dist/icons/PhArrowCounterClockwise.vue'
import PhArrowLeft from '@phosphor-icons/vue/dist/icons/PhArrowLeft.vue'
import PhArrowRight from '@phosphor-icons/vue/dist/icons/PhArrowRight.vue'
import PhArrowSquareOut from '@phosphor-icons/vue/dist/icons/PhArrowSquareOut.vue'
import PhArrowUpRight from '@phosphor-icons/vue/dist/icons/PhArrowUpRight.vue'
import PhArrowsIn from '@phosphor-icons/vue/dist/icons/PhArrowsIn.vue'
import PhArrowsLeftRight from '@phosphor-icons/vue/dist/icons/PhArrowsLeftRight.vue'
import PhArrowsOut from '@phosphor-icons/vue/dist/icons/PhArrowsOut.vue'
import PhBriefcase from '@phosphor-icons/vue/dist/icons/PhBriefcase.vue'
import PhBuildings from '@phosphor-icons/vue/dist/icons/PhBuildings.vue'
import PhCalendar from '@phosphor-icons/vue/dist/icons/PhCalendar.vue'
import PhCamera from '@phosphor-icons/vue/dist/icons/PhCamera.vue'
import PhCaretDown from '@phosphor-icons/vue/dist/icons/PhCaretDown.vue'
import PhCaretLeft from '@phosphor-icons/vue/dist/icons/PhCaretLeft.vue'
import PhCaretRight from '@phosphor-icons/vue/dist/icons/PhCaretRight.vue'
import PhChartBar from '@phosphor-icons/vue/dist/icons/PhChartBar.vue'
import PhChalkboardTeacher from '@phosphor-icons/vue/dist/icons/PhChalkboardTeacher.vue'
import PhChatCircleText from '@phosphor-icons/vue/dist/icons/PhChatCircleText.vue'
import PhCheck from '@phosphor-icons/vue/dist/icons/PhCheck.vue'
import PhCheckCircle from '@phosphor-icons/vue/dist/icons/PhCheckCircle.vue'
import PhClock from '@phosphor-icons/vue/dist/icons/PhClock.vue'
import PhCode from '@phosphor-icons/vue/dist/icons/PhCode.vue'
import PhCodeSimple from '@phosphor-icons/vue/dist/icons/PhCodeSimple.vue'
import PhCopy from '@phosphor-icons/vue/dist/icons/PhCopy.vue'
import PhFacebookLogo from '@phosphor-icons/vue/dist/icons/PhFacebookLogo.vue'
import PhShareNetwork from '@phosphor-icons/vue/dist/icons/PhShareNetwork.vue'
import PhTelegramLogo from '@phosphor-icons/vue/dist/icons/PhTelegramLogo.vue'
import PhXLogo from '@phosphor-icons/vue/dist/icons/PhXLogo.vue'
import PhCrown from '@phosphor-icons/vue/dist/icons/PhCrown.vue'
import PhCurrencyCircleDollar from '@phosphor-icons/vue/dist/icons/PhCurrencyCircleDollar.vue'
import PhDownloadSimple from '@phosphor-icons/vue/dist/icons/PhDownloadSimple.vue'
import PhEar from '@phosphor-icons/vue/dist/icons/PhEar.vue'
import PhEnvelopeSimple from '@phosphor-icons/vue/dist/icons/PhEnvelopeSimple.vue'
import PhEye from '@phosphor-icons/vue/dist/icons/PhEye.vue'
import PhFileCsv from '@phosphor-icons/vue/dist/icons/PhFileCsv.vue'
import PhFileDoc from '@phosphor-icons/vue/dist/icons/PhFileDoc.vue'
import PhFileText from '@phosphor-icons/vue/dist/icons/PhFileText.vue'
import PhFiles from '@phosphor-icons/vue/dist/icons/PhFiles.vue'
import PhFolderLock from '@phosphor-icons/vue/dist/icons/PhFolderLock.vue'
import PhGlobe from '@phosphor-icons/vue/dist/icons/PhGlobe.vue'
import PhGraduationCap from '@phosphor-icons/vue/dist/icons/PhGraduationCap.vue'
import PhHandshake from '@phosphor-icons/vue/dist/icons/PhHandshake.vue'
import PhHighlighter from '@phosphor-icons/vue/dist/icons/PhHighlighter.vue'
import PhHourglassMedium from '@phosphor-icons/vue/dist/icons/PhHourglassMedium.vue'
import PhImage from '@phosphor-icons/vue/dist/icons/PhImage.vue'
import PhInfo from '@phosphor-icons/vue/dist/icons/PhInfo.vue'
import PhInstagramLogo from '@phosphor-icons/vue/dist/icons/PhInstagramLogo.vue'
import PhLightning from '@phosphor-icons/vue/dist/icons/PhLightning.vue'
import PhLink from '@phosphor-icons/vue/dist/icons/PhLink.vue'
import PhLinkedinLogo from '@phosphor-icons/vue/dist/icons/PhLinkedinLogo.vue'
import PhListBullets from '@phosphor-icons/vue/dist/icons/PhListBullets.vue'
import PhListChecks from '@phosphor-icons/vue/dist/icons/PhListChecks.vue'
import PhListNumbers from '@phosphor-icons/vue/dist/icons/PhListNumbers.vue'
import PhLockSimple from '@phosphor-icons/vue/dist/icons/PhLockSimple.vue'
import PhLockSimpleOpen from '@phosphor-icons/vue/dist/icons/PhLockSimpleOpen.vue'
import PhMagnifyingGlass from '@phosphor-icons/vue/dist/icons/PhMagnifyingGlass.vue'
import PhMedal from '@phosphor-icons/vue/dist/icons/PhMedal.vue'
import PhMinus from '@phosphor-icons/vue/dist/icons/PhMinus.vue'
import PhPalette from '@phosphor-icons/vue/dist/icons/PhPalette.vue'
import PhPencilSimple from '@phosphor-icons/vue/dist/icons/PhPencilSimple.vue'
import PhPlay from '@phosphor-icons/vue/dist/icons/PhPlay.vue'
import PhPlayCircle from '@phosphor-icons/vue/dist/icons/PhPlayCircle.vue'
import PhPlus from '@phosphor-icons/vue/dist/icons/PhPlus.vue'
import PhQuestion from '@phosphor-icons/vue/dist/icons/PhQuestion.vue'
import PhQuotes from '@phosphor-icons/vue/dist/icons/PhQuotes.vue'
import PhSealCheck from '@phosphor-icons/vue/dist/icons/PhSealCheck.vue'
import PhGear from '@phosphor-icons/vue/dist/icons/PhGear.vue'
import PhShieldCheck from '@phosphor-icons/vue/dist/icons/PhShieldCheck.vue'
import PhSmiley from '@phosphor-icons/vue/dist/icons/PhSmiley.vue'
import PhSparkle from '@phosphor-icons/vue/dist/icons/PhSparkle.vue'
import PhSquaresFour from '@phosphor-icons/vue/dist/icons/PhSquaresFour.vue'
import PhStar from '@phosphor-icons/vue/dist/icons/PhStar.vue'
import PhStudent from '@phosphor-icons/vue/dist/icons/PhStudent.vue'
import PhTarget from '@phosphor-icons/vue/dist/icons/PhTarget.vue'
import PhTextAa from '@phosphor-icons/vue/dist/icons/PhTextAa.vue'
import PhTextAlignJustify from '@phosphor-icons/vue/dist/icons/PhTextAlignJustify.vue'
import PhTextIndent from '@phosphor-icons/vue/dist/icons/PhTextIndent.vue'
import PhTextOutdent from '@phosphor-icons/vue/dist/icons/PhTextOutdent.vue'
import PhTextT from '@phosphor-icons/vue/dist/icons/PhTextT.vue'
import PhTextTSlash from '@phosphor-icons/vue/dist/icons/PhTextTSlash.vue'
import PhTiktokLogo from '@phosphor-icons/vue/dist/icons/PhTiktokLogo.vue'
import PhTrash from '@phosphor-icons/vue/dist/icons/PhTrash.vue'
import PhTrendUp from '@phosphor-icons/vue/dist/icons/PhTrendUp.vue'
import PhTrophy from '@phosphor-icons/vue/dist/icons/PhTrophy.vue'
import PhUploadSimple from '@phosphor-icons/vue/dist/icons/PhUploadSimple.vue'
import PhUser from '@phosphor-icons/vue/dist/icons/PhUser.vue'
import PhUserCirclePlus from '@phosphor-icons/vue/dist/icons/PhUserCirclePlus.vue'
import PhUsers from '@phosphor-icons/vue/dist/icons/PhUsers.vue'
import PhUsersThree from '@phosphor-icons/vue/dist/icons/PhUsersThree.vue'
import PhWallet from '@phosphor-icons/vue/dist/icons/PhWallet.vue'
import PhWarning from '@phosphor-icons/vue/dist/icons/PhWarning.vue'
import PhWarningCircle from '@phosphor-icons/vue/dist/icons/PhWarningCircle.vue'
import PhWhatsappLogo from '@phosphor-icons/vue/dist/icons/PhWhatsappLogo.vue'
import PhX from '@phosphor-icons/vue/dist/icons/PhX.vue'
import PhXCircle from '@phosphor-icons/vue/dist/icons/PhXCircle.vue'
import PhYoutubeLogo from '@phosphor-icons/vue/dist/icons/PhYoutubeLogo.vue'

const props = withDefaults(
  defineProps<{
    name: string
    size?: number | string
    color?: string
    weight?: 'thin' | 'light' | 'regular' | 'bold' | 'fill' | 'duotone'
  }>(),
  {
    size: 20,
    weight: 'regular',
  },
)

// Keep the public string API, but import only icons used by the app. A
// namespace import prevents tree-shaking and ships the entire Phosphor
// catalog in every page's client bundle.
const ICONS: Record<string, any> = {
  'arrow-clockwise': PhArrowClockwise, 'arrow-counter-clockwise': PhArrowCounterClockwise,
  'arrow-left': PhArrowLeft, 'arrow-right': PhArrowRight, 'arrow-square-out': PhArrowSquareOut,
  'arrow-up-right': PhArrowUpRight, 'arrows-in': PhArrowsIn, 'arrows-left-right': PhArrowsLeftRight,
  'arrows-out': PhArrowsOut, briefcase: PhBriefcase, buildings: PhBuildings, calendar: PhCalendar,
  camera: PhCamera, 'caret-down': PhCaretDown, 'caret-left': PhCaretLeft, 'caret-right': PhCaretRight,
  'chart-bar': PhChartBar, 'chalkboard-teacher': PhChalkboardTeacher, 'chat-circle-text': PhChatCircleText,
  check: PhCheck, 'check-circle': PhCheckCircle, clock: PhClock, code: PhCode, 'code-simple': PhCodeSimple,
  copy: PhCopy, crown: PhCrown, 'currency-circle-dollar': PhCurrencyCircleDollar, 'download-simple': PhDownloadSimple,
  ear: PhEar, 'facebook-logo': PhFacebookLogo, 'share-network': PhShareNetwork,
  'telegram-logo': PhTelegramLogo, 'x-logo': PhXLogo, 'envelope-simple': PhEnvelopeSimple, eye: PhEye, 'file-csv': PhFileCsv,
  'file-doc': PhFileDoc, 'file-text': PhFileText, files: PhFiles, 'folder-lock': PhFolderLock, globe: PhGlobe,
  'graduation-cap': PhGraduationCap, handshake: PhHandshake, highlighter: PhHighlighter,
  'hourglass-medium': PhHourglassMedium, image: PhImage, info: PhInfo, 'instagram-logo': PhInstagramLogo,
  lightning: PhLightning, link: PhLink, 'linkedin-logo': PhLinkedinLogo, 'list-bullets': PhListBullets,
  'list-checks': PhListChecks, 'list-numbers': PhListNumbers, 'lock-simple': PhLockSimple,
  'lock-simple-open': PhLockSimpleOpen, 'magnifying-glass': PhMagnifyingGlass, minus: PhMinus,
  palette: PhPalette, 'pencil-simple': PhPencilSimple, medal: PhMedal, play: PhPlay, 'play-circle': PhPlayCircle,
  plus: PhPlus, question: PhQuestion, quotes: PhQuotes, 'seal-check': PhSealCheck, settings: PhGear,
  'shield-check': PhShieldCheck, smiley: PhSmiley, sparkle: PhSparkle, 'squares-four': PhSquaresFour,
  star: PhStar, student: PhStudent, target: PhTarget, 'text-aa': PhTextAa,
  'text-align-justify': PhTextAlignJustify, 'text-indent': PhTextIndent, 'text-outdent': PhTextOutdent,
  'text-t': PhTextT, 'text-t-slash': PhTextTSlash, 'tiktok-logo': PhTiktokLogo, trash: PhTrash,
  'upload-simple': PhUploadSimple, user: PhUser, 'user-circle-plus': PhUserCirclePlus, users: PhUsers,
  'users-three': PhUsersThree, 'trend-up': PhTrendUp, trophy: PhTrophy, wallet: PhWallet, warning: PhWarning, 'warning-circle': PhWarningCircle,
  'whatsapp-logo': PhWhatsappLogo, x: PhX, 'x-circle': PhXCircle, 'youtube-logo': PhYoutubeLogo,
}

const normalizeName = (raw: string): string => {
  const value = raw.replace(/^ph-/i, '')
  if (!value.startsWith('Ph')) return value
  return value.slice(2).replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`).replace(/^-/, '')
}

const resolvedComponent = computed(() => ICONS[normalizeName(props.name)] || PhQuestion)
</script>

<template>
  <component
    :is="resolvedComponent"
    :size="size"
    :color="color"
    :weight="weight"
    class="inline-block shrink-0"
  />
</template>
