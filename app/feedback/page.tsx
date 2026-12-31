"use client";

import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { type UseFormReturn, useForm } from "react-hook-form";
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Check, Star } from "lucide-react";
import toast from "react-hot-toast";
import {
  type FeedbackCompetency,
  type FeedbackModuleKey,
  type FeedbackQuestion,
  type FeedbackQuestionModule,
  type FeedbackReceiversResponse,
  type FeedbackReceiver,
  type FeedbackSurveyType,
  type QuestionsResponse,
  type SubmitSurveyPayload,
  getFeedbackApiErrorCode,
  getFeedbackApiErrorLinkType,
  getFeedbackApiErrorMessage,
  getQuestions,
  getReceivers,
  submitSurvey,
} from "@/lib/feedbackClient";
import {
  buildFeedbackSubmitAnswers,
  getFeedbackFreeTextMaxLength,
  getLikertGuideItems,
  getLikertLevelLabel,
  getOrderedChoiceOptions,
  getQuestionScaleMax,
  getQuestionScaleMin,
  hasAnyAnsweredFeedbackQuestion,
  hasAnsweredFeedbackQuestion,
  isEmptyFeedbackAnswerValue,
  isChoiceQuestion,
  MAX_FEEDBACK_FREE_TEXT,
  MAX_PULSE_FREE_TEXT,
  parsePercentageValue,
  sanitizePercentageInput,
  validateFeedbackAnswer,
} from "@/lib/feedbackSurvey";
import {
  createClosedSuccessOverlay,
  createEmptyModuleFormValues,
  getStateAfterSuccessOverlayClose,
  type ModuleFormValues,
  type ModuleStartTimes,
  type SuccessOverlayState,
} from "@/lib/feedbackFormState";
import { FEEDBACK_FEATURE_FLAGS } from "@/lib/feedbackFeatureFlags";
import {
  getAutoSelectedReceiverId,
  getFeedbackLinkTokenErrorDisplayCopy,
  getGeneralCommentPayloadValue,
  getSurveySubmitButtonLabel,
  isFeedbackLinkTokenErrorCode,
  shouldShowGeneralCommentField,
  type FeedbackLinkTokenErrorCode,
} from "@/lib/feedbackSurveyUi";
import LottieSpinner from "@/components/global/loader/lottie-spinner";

type FeedbackTab = FeedbackModuleKey;
type ModuleSuccessState = Record<FeedbackTab, boolean>;
type FeedbackLinkTokenErrorState = {
  code: FeedbackLinkTokenErrorCode;
  message?: string;
  feedbackLinkType?: string;
};

type NormalizedFeedbackModule = {
  available: boolean;
  competency?: FeedbackCompetency;
  questions: FeedbackQuestion[];
};

const PERCENTAGE_GUIDE_TEXT =
  "0-100 arası ham yüzde değeri gir. Ondalık gerekiyorsa yalnızca virgül kullan.";
const PERCENTAGE_SLIDER_COLOR = "#0057FF";
const VALUES_OPTION_LABELS = {
  did: "Yaptı",
  didnt: "Yapmadı",
} as const;
const meeting2027Ids = new Set([
  "64302db8-654a-544b-81ff-609d9a8cdbbc",
  "d75f32c6-b836-5655-b643-91c9af292c45",
]);
const requiredAnswerCompetencyIds = new Set([
  ...Array.from(meeting2027Ids),
  "f8b676fb-e80e-567b-9306-79325bfe3f5f",
  "0bf2765d-e233-52ae-82c8-534f74917a56",
  "709b3f50-3b16-5117-9af9-f2b93a435ab8",
  "3fea28c3-e6b7-5a11-998f-94e978950146",
]);
const yesNoOptionLabels = { did: "Evet", didnt: "Hayır" } as const;
const akbankMeetingCompetencyId = "4df14b8a-0080-44dc-9029-ce291e16f600";
const meetingTitleQuestionId = "9fc08857-3d21-4367-b89c-4713b62b7281";
const meetingSuggestionQuestionId = "31b39f94-454e-47d0-9e64-7f5a2bc69272";
const CHOICE_SELECTED_SURFACE =
  "border-[#F0E4DD] bg-[#F7EFEC]/90 text-[#8E8A84] shadow-[0_14px_34px_rgba(221,201,189,0.28)]";
const CHOICE_UNSELECTED_SURFACE =
  "border-transparent bg-transparent text-[#66707A] hover:border-[#EFE5DE]/70 hover:bg-[#FBF6F2]/65";
const ISY_SUCCESS_REDIRECT_DELAY_MS = 8000;
const optionalAnswerPlaceholder = "İsteğe bağlı...";

function getReceiverEmail(receiver: FeedbackReceiver) {
  return (
    receiver.email ||
    receiver.email_address ||
    receiver.receiver_email ||
    ""
  ).trim();
}

function formatReceiverLabel(receiver: FeedbackReceiver) {
  const email = getReceiverEmail(receiver);
  const name = receiver.name?.trim();
  if (name) return name;
  if (email) return email;
  return `ID: ${receiver.feedback_receiver_id}`;
}

function isRequiredSurveyQuestion(
  question: FeedbackQuestion,
  isAkbankMeetingSurvey: boolean,
) {
  return isAkbankMeetingSurvey
    ? question.question_id !== meetingSuggestionQuestionId
    : question.type !== "free_text";
}

function getRequiredSurveyQuestionMessage(question: FeedbackQuestion) {
  return `${question.order}. soru boş bırakılamaz.`;
}

function getQuestionSpecificApiError(
  error: unknown,
  questions: FeedbackQuestion[],
): string | null {
  const message = getFeedbackApiErrorMessage(error);
  const missingOptionIdMatch = message.match(
    /^answer_value for (.+?) must be a non-empty option_id$/i,
  );
  const missingQuestionId = missingOptionIdMatch?.[1];
  if (!missingQuestionId) return null;

  const question = questions.find(
    (item) => item.question_id === missingQuestionId,
  );
  return question ? getRequiredSurveyQuestionMessage(question) : null;
}

function formatApiError(error: unknown, questions: FeedbackQuestion[] = []) {
  const raw = error instanceof Error ? error.message : `${error}`;
  const code = getFeedbackApiErrorCode(error);
  const message = getFeedbackApiErrorMessage(error);
  const questionSpecificMessage = getQuestionSpecificApiError(error, questions);

  if (questionSpecificMessage) {
    return questionSpecificMessage;
  }

  if (raw === "Failed to fetch" || message === "Failed to fetch") {
    return "Bağlantı kurulamadı. Sayfayı yenileyip tekrar deneyin.";
  }

  if (code === "REQUEST_TIMEOUT") {
    return "İstek zaman aşımına uğradı. Lütfen tekrar deneyin.";
  }

  if (code === "NETWORK_ERROR") {
    return "Bağlantı kurulamadı. Sayfayı yenileyip tekrar deneyin.";
  }

  if (code === "403" || code === "AUTH_001" || code === "AUTH_002") {
    return "Geri bildirimi şu anda yükleyemedik. Lütfen tekrar deneyin.";
  }

  if (
    code === "404" ||
    code === "QUEST_001" ||
    code === "COMP_001" ||
    code === "COMP_002"
  ) {
    return "Şu anda kullanılabilir soru veya yetkinlik yok.";
  }

  if (code?.startsWith("VAL_")) {
    return (
      message || "Bazı yanıtlar geçersiz. Lütfen kontrol edip tekrar deneyin."
    );
  }

  return message || raw || "Bir şeyler ters gitti. Lütfen tekrar deneyin.";
}

function getFeedbackLinkTokenError(
  error: unknown,
): FeedbackLinkTokenErrorState | null {
  const code = getFeedbackApiErrorCode(error);
  if (!isFeedbackLinkTokenErrorCode(code)) return null;

  return {
    code,
    message: getFeedbackApiErrorMessage(error),
    feedbackLinkType: getFeedbackApiErrorLinkType(error),
  };
}

function createEmptyModule(): NormalizedFeedbackModule {
  return { available: false, questions: [] };
}

function normalizeFeedbackModule(
  module: FeedbackQuestionModule | undefined,
): NormalizedFeedbackModule {
  if (!module) return createEmptyModule();

  return {
    available: module.available,
    competency: module.competency,
    questions: module.questions || [],
  };
}

function normalizeQuestionsResponse(
  response?: QuestionsResponse,
): Record<FeedbackTab, NormalizedFeedbackModule> {
  if (!response) {
    return {
      survey: createEmptyModule(),
      values: createEmptyModule(),
    };
  }

  const legacySurveyAvailable = Boolean(
    response.competency || response.questions?.length,
  );

  const survey =
    response.feedback_modules?.survey ||
    ({
      available: legacySurveyAvailable,
      competency: response.competency,
      questions: response.questions || [],
    } satisfies FeedbackQuestionModule);

  const values =
    response.feedback_modules?.values ||
    ({
      available: false,
      questions: [],
    } satisfies FeedbackQuestionModule);

  return {
    survey: normalizeFeedbackModule(survey),
    values: normalizeFeedbackModule(values),
  };
}

function sortQuestions(questions: FeedbackQuestion[]) {
  return questions.slice().sort((a, b) => a.order - b.order);
}

function getSubmitButtonLabel(module: FeedbackTab) {
  return module === "survey"
    ? getSurveySubmitButtonLabel(false)
    : "Davranış Değerlendirmesini Gönder";
}

function getSuccessCopy(module: FeedbackTab) {
  return module === "survey"
    ? "Anket yanıtların kaydedildi."
    : "Davranış değerlendirmesi kaydedildi.";
}

function getPreferredActiveTab(
  surveyVisible: boolean,
  valuesVisible: boolean,
): FeedbackTab {
  if (surveyVisible) return "survey";
  if (valuesVisible) return "values";
  return "survey";
}

function validateSubmittedModuleAnswers(
  questions: FeedbackQuestion[],
  answers: ModuleFormValues["answers"],
  freeTextMaxLength = MAX_FEEDBACK_FREE_TEXT,
  isAkbankMeetingSurvey = false,
  requireAllAnswers = false,
) {
  for (const question of questions) {
    const rawValue = answers[question.question_id];
    const isBlank = isAkbankMeetingSurvey
      ? !hasAnsweredFeedbackQuestion(question, rawValue)
      : isEmptyFeedbackAnswerValue(rawValue);
    if (isBlank) {
      if (
        !requireAllAnswers &&
        FEEDBACK_FEATURE_FLAGS.allowBlankSurveyAnswers &&
        !isRequiredSurveyQuestion(question, isAkbankMeetingSurvey)
      ) {
        continue;
      }

      return getRequiredSurveyQuestionMessage(question);
    }

    const verdict = validateFeedbackAnswer(
      question,
      rawValue,
      getFeedbackFreeTextMaxLength(question, freeTextMaxLength),
      requireAllAnswers,
    );
    if (verdict !== true) {
      return verdict;
    }
  }

  return null;
}

function validateOptionalModuleAnswers(
  questions: FeedbackQuestion[],
  answers: ModuleFormValues["answers"],
  freeTextMaxLength = MAX_FEEDBACK_FREE_TEXT,
) {
  let answeredQuestionCount = 0;

  for (const question of questions) {
    const rawValue = answers[question.question_id];
    if (isEmptyFeedbackAnswerValue(rawValue)) {
      continue;
    }

    answeredQuestionCount += 1;
    const verdict = validateFeedbackAnswer(
      question,
      rawValue,
      getFeedbackFreeTextMaxLength(question, freeTextMaxLength),
    );
    if (verdict !== true) {
      return verdict;
    }
  }

  if (answeredQuestionCount === 0) {
    return "Lütfen bir davranış ilkesi seçin.";
  }

  return null;
}

function getCompletionTimeSeconds(startTime: number | null) {
  if (!startTime) return undefined;
  return Math.round((Date.now() - startTime) / 1000);
}

function FeedbackPageShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen min-h-[100dvh]">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-[url('/bg-df.png')] bg-cover bg-center bg-no-repeat"
      />
      <style jsx>{`
        .percentage-slider {
          -webkit-appearance: none;
          appearance: none;
          background: ${PERCENTAGE_SLIDER_COLOR};
        }

        .percentage-slider::-webkit-slider-runnable-track {
          height: 12px;
          border-radius: 999px;
          background: ${PERCENTAGE_SLIDER_COLOR};
        }

        .percentage-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          margin-top: -7px;
          height: 24px;
          width: 24px;
          border-radius: 999px;
          border: 3px solid #ffffff;
          background: ${PERCENTAGE_SLIDER_COLOR};
          box-shadow: 0 10px 18px rgba(0, 87, 255, 0.22);
        }

        .percentage-slider::-moz-range-track {
          height: 12px;
          border-radius: 999px;
          background: ${PERCENTAGE_SLIDER_COLOR};
        }

        .percentage-slider::-moz-range-thumb {
          height: 24px;
          width: 24px;
          border-radius: 999px;
          border: 3px solid #ffffff;
          background: ${PERCENTAGE_SLIDER_COLOR};
          box-shadow: 0 10px 18px rgba(0, 87, 255, 0.22);
        }
      `}</style>
      {children}
    </div>
  );
}

function FeedbackLoadingOverlay() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[url('/bg-df.png')] bg-cover bg-center bg-no-repeat">
      <LottieSpinner size={180} />
    </div>
  );
}

type FeedbackHeaderPartner = "Akbank" | "İş Yatırım";

function FeedbackPageHeader({
  partner,
  isSelfMode,
  hasSingleReceiver = false,
}: {
  partner?: FeedbackHeaderPartner;
  isSelfMode: boolean;
  hasSingleReceiver?: boolean;
}) {
  return (
    <header
      className={`rounded-2xl border border-gray-200 bg-white/95 px-5 py-[18px] shadow-sm ${
        partner
          ? "flex items-start justify-between gap-4"
          : "flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4"
      }`}
    >
      {partner ? (
        <>
          {partner === "Akbank" && (
            <Image
              src="/akbank-logo.svg"
              alt="Akbank"
              width={250}
              height={28}
              className="h-auto w-60 max-w-[35%] shrink-0 self-center"
              priority
            />
          )}
          <div className="flex min-w-0 items-center gap-4">
            <Image
              src="/up.svg"
              alt="UP"
              width={64}
              height={64}
              className="h-12 w-auto sm:h-16"
            />
            <div className="min-w-0">
              <h1 className="font-righteous text-[32px] leading-none tracking-[-0.03em] text-title-black sm:text-[40px]">
                Pulse
              </h1>
            </div>
          </div>
          {partner === "İş Yatırım" && (
            <Image
              src="/is-yatirim-logo.png"
              alt="İş Yatırım"
              width={222}
              height={58}
              className="mr-1 h-10 w-auto shrink-0 self-center object-contain sm:h-12"
              priority
            />
          )}
        </>
      ) : (
        <>
          <Image
            src="/up.svg"
            alt="UP"
            width={64}
            height={64}
            className="h-12 w-auto sm:h-16"
          />
          <div className="flex-1 space-y-1">
            <div className="space-y-1">
              <h1 className="text-[18px] font-bold tracking-[-0.3px] text-title-black">
                {isSelfMode ? "Öz Değerlendirme" : "İleri Bildirim Ver"}
              </h1>
              <p className="text-[13px] text-text-description-gray">
                {isSelfMode
                  ? "Soruları yanıtla, kendini değerlendir, öz farkındalığını geliştir."
                  : hasSingleReceiver
                    ? "Soruları yanıtla ve ileri bildirimi gönder."
                    : "Bir ekip arkadaşı seç, soruları yanıtla ve ileri bildirimi gönder."}
              </p>
            </div>
          </div>
        </>
      )}
    </header>
  );
}

function FeedbackLinkTokenErrorScreen({
  error,
  partner,
  isSelfMode,
}: {
  error: FeedbackLinkTokenErrorState;
  partner?: FeedbackHeaderPartner;
  isSelfMode: boolean;
}) {
  const copy = getFeedbackLinkTokenErrorDisplayCopy(error);
  const isCompleted = error.code === "LINK_USED";

  return (
    <FeedbackPageShell>
      <div className="relative z-10 mx-auto max-w-6xl space-y-4 px-2 pb-28 pt-5 sm:px-4">
        <FeedbackPageHeader partner={partner} isSelfMode={isSelfMode} />
        <div
          className={`rounded-2xl border px-6 py-5 shadow-sm ${
            isCompleted
              ? "border-emerald-200 bg-emerald-50"
              : "border-[#F3B4AF] bg-[#FFF4F3]"
          }`}
        >
          <p
            className={`text-[18px] font-semibold ${
              isCompleted ? "text-emerald-700" : "text-[#D44C42]"
            }`}
          >
            {copy.title}
          </p>
          {copy.description ? (
            <p
              className={`mt-2 text-[15px] ${
                isCompleted ? "text-emerald-700" : "text-[#8A4A45]"
              }`}
            >
              {copy.description}
            </p>
          ) : null}
        </div>
      </div>
    </FeedbackPageShell>
  );
}

function QuestionField({
  form,
  module,
  question,
  freeTextMaxLength = MAX_FEEDBACK_FREE_TEXT,
  isAkbankMeetingSurvey = false,
  required = false,
}: {
  form: UseFormReturn<ModuleFormValues>;
  module: FeedbackTab;
  question: FeedbackQuestion;
  freeTextMaxLength?: number;
  isAkbankMeetingSurvey?: boolean;
  required?: boolean;
}) {
  const isMeetingTitle =
    isAkbankMeetingSurvey && question.question_id === meetingTitleQuestionId;
  const optionalQuestionId = isAkbankMeetingSurvey
    ? meetingSuggestionQuestionId
    : meetingTitleQuestionId;
  const booleanLabels = isAkbankMeetingSurvey
    ? yesNoOptionLabels
    : VALUES_OPTION_LABELS;
  const rawQuestionValue = form.watch(`answers.${question.question_id}`);
  const questionValue =
    typeof rawQuestionValue === "string" ? rawQuestionValue : "";
  const answerMaxLength = getFeedbackFreeTextMaxLength(question, freeTextMaxLength);
  const multiSelectValues = Array.isArray(rawQuestionValue)
    ? rawQuestionValue
    : [];
  const answerErrors = form.formState.errors.answers as
    | Record<string, { message?: string }>
    | undefined;
  const errorMessage = answerErrors?.[question.question_id]?.message;

  const questionScaleMin = getQuestionScaleMin(question);
  const questionScaleMax = getQuestionScaleMax(question);
  const parsedPercentageSliderValue = parsePercentageValue(questionValue);
  const percentageSliderValue =
    questionValue === ""
      ? String(questionScaleMin ?? 0)
      : Number.isFinite(parsedPercentageSliderValue)
        ? String(parsedPercentageSliderValue)
        : String(questionScaleMin ?? 0);
  const currentLikertValue = questionValue === "" ? null : Number(questionValue);
  const isValuesQuestion = module === "values";
  const choiceOptions = getOrderedChoiceOptions(question);
  const booleanOptions = isValuesQuestion
    ? (["did"] as const)
    : (["did", "didnt"] as const);
  const containerClass = isValuesQuestion
    ? `relative overflow-hidden rounded-[14px] border bg-white px-4 py-3 transition-colors ${
        questionValue === "did"
          ? "border-emerald-600 bg-emerald-50"
          : questionValue === "didnt"
            ? "border-gray-300 bg-white"
            : "border-gray-200"
      }`
    : "rounded-[14px] border border-gray-200 bg-white px-5 py-4";
  const labelClass = isValuesQuestion
    ? "block text-[13px] font-medium leading-6 text-title-black"
    : "block text-[13px] font-medium leading-6 text-title-black";
  const answerFieldName = `answers.${question.question_id}` as const;

  const setAnswerValue = (value: string | string[]) => {
    form.setValue(answerFieldName, value, {
      shouldValidate: true,
      shouldDirty: true,
    });
  };

  const toggleMultiSelectOption = (optionId: string) => {
    const nextValues = multiSelectValues.includes(optionId)
      ? multiSelectValues.filter((value) => value !== optionId)
      : [...multiSelectValues, optionId];

    setAnswerValue(nextValues);
  };

  useEffect(() => {
    if (question.type !== "multi_select") return;

    form.register(answerFieldName, {
      validate: (value) => validateFeedbackAnswer(question, value),
    });
  }, [answerFieldName, form, question]);

  return (
    <div className={containerClass}>
      <label className={labelClass}>
        {question.order}.{" "}
        {isMeetingTitle
          ? "Hangi toplantıyı değerlendiriyorsun?"
          : question.question_text}
        {required ? (
          <span className="ml-1 text-red-600" aria-hidden="true">*</span>
        ) : null}
      </label>

      {question.type === "likert" ? (
        <div className="mt-2 space-y-1">
          <div className="flex flex-wrap gap-1.5">
            {Array.from({
              length: (questionScaleMax ?? 5) - (questionScaleMin ?? 1) + 1,
            }).map((_, index) => {
              const value = (questionScaleMin ?? 1) + index;
              const active =
                currentLikertValue !== null && currentLikertValue >= value;
              const meetingLabel = question.scale_labels?.display?.startsWith("0 - Toplantım olmadı,")
                ? getLikertGuideItems(question)[index] : undefined;
              const levelLabel = getLikertLevelLabel(question, value);

              return (
                <button
                  key={value}
                  type="button"
                  onClick={() =>
                    setAnswerValue(
                      FEEDBACK_FEATURE_FLAGS.allowRepeatSelectionUndo &&
                        currentLikertValue === value
                        ? ""
                        : String(value),
                    )
                  }
                  className="inline-flex rounded transition-transform duration-150 hover:scale-110 focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0"
                  aria-label={
                    meetingLabel ?? (levelLabel
                      ? `Puan ${value} - ${levelLabel}`
                      : `Puan ${value}`)
                  }
                  aria-pressed={active}
                >
                  <Star
                    className="h-[26px] w-[26px]"
                    strokeWidth={1.5}
                    fill={active ? "#fbbf24" : "transparent"}
                    color={active ? "#f59e0b" : "#d1d5db"}
                  />
                </button>
              );
            })}
          </div>
          <input
            type="hidden"
            {...form.register(`answers.${question.question_id}`, {
              validate: (value) => validateFeedbackAnswer(question, value),
            })}
          />
        </div>
      ) : question.type === "percentage" ? (
        <div className="mt-3 rounded-2xl border border-sky-100 bg-sky-50/70 p-4">
          <div className="flex flex-col items-center justify-center gap-4 md:flex-row md:gap-5">
            <div className="flex items-center gap-3">
              <span className="text-lg font-semibold text-sky-800">%</span>
              <input
                type="text"
                inputMode="decimal"
                value={questionValue}
                onChange={(event) =>
                  setAnswerValue(sanitizePercentageInput(event.target.value))
                }
                placeholder="0"
                className="w-28 rounded-xl border border-sky-200 bg-white px-3 py-2 text-center text-lg text-title-black font-poppins shadow-sm outline-none transition focus:border-sky-400 sm:text-xl"
              />
            </div>
            <div className="flex w-full max-w-3xl items-center gap-4">
              <input
                type="range"
                min={questionScaleMin ?? 0}
                max={questionScaleMax ?? 100}
                step="0.1"
                value={percentageSliderValue}
                style={{ accentColor: PERCENTAGE_SLIDER_COLOR }}
                onChange={(event) =>
                  setAnswerValue(event.target.value.replace(".", ","))
                }
                className="percentage-slider h-3 w-full cursor-pointer rounded-full"
              />
              <div className="min-w-fit text-sm text-sky-900/70 font-poppins">
                {`${questionScaleMin ?? 0} - ${questionScaleMax ?? 100}`}
              </div>
            </div>
          </div>
          <input
            type="hidden"
            {...form.register(`answers.${question.question_id}`, {
              validate: (value) => validateFeedbackAnswer(question, value),
            })}
          />
        </div>
      ) : question.type === "boolean" ? (
        <div className="mt-3 flex items-center gap-3">
          {booleanOptions.map((value) => {
            const active = questionValue === value;

            return (
              <button
                key={value}
                type="button"
                onClick={() =>
                  setAnswerValue(
                    FEEDBACK_FEATURE_FLAGS.allowRepeatSelectionUndo && active
                      ? ""
                      : value,
                  )
                }
                className="group flex flex-col items-center gap-1"
                aria-pressed={active}
              >
                <span
                  className={`flex h-[50px] w-[50px] items-center justify-center rounded-full border-[1.5px] bg-gray-50 transition-transform duration-150 group-hover:scale-105 ${
                    active
                      ? value === "did"
                        ? "border-emerald-600 bg-emerald-100 text-emerald-700"
                        : "border-gray-300 bg-gray-100 text-gray-600"
                      : "border-gray-200 text-gray-400"
                  }`}
                >
                  <Image
                    src={
                      value === "did"
                        ? "/up_face_mutlu_icon.svg"
                        : "/up_face_uzgun_icon.svg"
                    }
                    alt={isAkbankMeetingSurvey ? "" : booleanLabels[value]}
                    width={24}
                    height={24}
                    className={`${active ? "" : "grayscale opacity-50"}`}
                  />
                </span>
                <span
                  className={`text-[11px] font-medium ${
                    active
                      ? value === "did"
                        ? "text-emerald-700"
                        : "text-gray-600"
                      : "text-gray-400"
                  }`}
                >
                  {booleanLabels[value]}
                </span>
              </button>
            );
          })}
          <input
            type="hidden"
            {...form.register(`answers.${question.question_id}`, {
              validate: (value) => {
                if (module === "values" && (!value || value === "")) {
                  return true;
                }

                return validateFeedbackAnswer(question, value);
              },
            })}
          />
        </div>
      ) : question.type === "emoji_choice" ? (
        <div className="mt-5 flex flex-wrap items-stretch justify-center gap-x-6 gap-y-5 sm:gap-x-8 md:gap-x-10">
          {choiceOptions.map((option) => {
            const active = questionValue === option.option_id;
            const description = option.description?.trim();

            return (
              <button
                key={option.option_id}
                type="button"
                onClick={() =>
                  setAnswerValue(
                    FEEDBACK_FEATURE_FLAGS.allowRepeatSelectionUndo && active
                      ? ""
                      : option.option_id,
                  )
                }
                className={`group flex min-w-[112px] flex-col items-center gap-3 rounded-[30px] px-5 py-4 font-poppins transition-all duration-200 focus:outline-none focus-visible:ring-0 ${
                  active ? CHOICE_SELECTED_SURFACE : CHOICE_UNSELECTED_SURFACE
                }`}
                aria-pressed={active}
              >
                <span className="text-[36px] leading-none sm:text-[40px]">
                  {option.emoji}
                </span>
                <span className="flex max-w-[220px] flex-col items-center gap-1 text-center">
                  <span
                    className={`text-[15px] leading-tight tracking-[-0.01em] sm:text-[17px] ${
                      active ? "text-[#96908A]" : "text-[#67707A]"
                    }`}
                  >
                    {option.label}
                  </span>
                  {description ? (
                    <span className="text-[12px] leading-snug tracking-normal text-[#8A949E] sm:text-[13px]">
                      {description}
                    </span>
                  ) : null}
                </span>
              </button>
            );
          })}
          <input
            type="hidden"
            {...form.register(`answers.${question.question_id}`, {
              validate: (value) => validateFeedbackAnswer(question, value),
            })}
          />
        </div>
      ) : question.type === "text_choice" ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
          {choiceOptions.map((option) => {
            const active = questionValue === option.option_id;
            const description = option.description?.trim();

            return (
              <button
                key={option.option_id}
                type="button"
                onClick={() =>
                  setAnswerValue(
                    FEEDBACK_FEATURE_FLAGS.allowRepeatSelectionUndo && active
                      ? ""
                      : option.option_id,
                  )
                }
                className={`inline-flex min-w-[132px] max-w-full flex-col items-center justify-center gap-1 rounded-full border px-7 py-4 text-center font-poppins transition-all duration-200 focus:outline-none focus-visible:ring-0 sm:min-w-[148px] ${
                  active ? CHOICE_SELECTED_SURFACE : CHOICE_UNSELECTED_SURFACE
                }`}
                aria-pressed={active}
              >
                <span className="text-[15px] leading-tight tracking-[-0.01em] sm:text-[17px]">
                  {option.label}
                </span>
                {description ? (
                  <span className="max-w-[260px] text-[12px] leading-snug tracking-normal text-[#8A949E] sm:text-[13px]">
                    {description}
                  </span>
                ) : null}
              </button>
            );
          })}
          <input
            type="hidden"
            {...form.register(`answers.${question.question_id}`, {
              validate: (value) => validateFeedbackAnswer(question, value),
            })}
          />
        </div>
      ) : question.type === "multi_select" ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
          {choiceOptions.map((option) => {
            const active = multiSelectValues.includes(option.option_id);
            const description = option.description?.trim();

            return (
              <button
                key={option.option_id}
                type="button"
                onClick={() => toggleMultiSelectOption(option.option_id)}
                className={`inline-flex min-w-[132px] max-w-full items-center justify-center gap-2 rounded-full border px-6 py-4 text-center font-poppins transition-all duration-200 focus:outline-none focus-visible:ring-0 sm:min-w-[148px] ${
                  active ? CHOICE_SELECTED_SURFACE : CHOICE_UNSELECTED_SURFACE
                }`}
                aria-pressed={active}
              >
                {active ? (
                  <Check className="h-4 w-4 shrink-0" strokeWidth={2.4} />
                ) : null}
                <span className="flex max-w-[260px] flex-col items-center gap-1">
                  <span className="text-[15px] leading-tight tracking-[-0.01em] sm:text-[17px]">
                    {option.label}
                  </span>
                  {description ? (
                    <span className="text-[12px] leading-snug tracking-normal text-[#8A949E] sm:text-[13px]">
                      {description}
                    </span>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <textarea
          rows={4}
          maxLength={answerMaxLength}
          aria-required={required || isMeetingTitle || undefined}
          className="mt-3 w-full rounded-[10px] border border-gray-200 bg-white px-3 py-2.5 text-sm text-title-black outline-none transition-colors focus:border-primary"
          placeholder={
            !required && question.question_id === optionalQuestionId
              ? optionalAnswerPlaceholder
              : undefined
          }
          {...form.register(`answers.${question.question_id}`, {
            validate: (value) =>
              validateFeedbackAnswer(question, value, answerMaxLength, required),
            maxLength: {
              value: answerMaxLength,
              message: `En fazla ${answerMaxLength} karakter.`,
            },
          })}
        />
      )}

      {question.type === "likert" || question.type === "percentage" ? (
        <div
          className={
            question.type === "likert"
              ? "mt-3 space-y-1 text-[13px] font-medium leading-5 text-[#7D8792]"
              : "mt-2 text-[11px] text-gray-400"
          }
        >
          {question.type === "likert" ? (
            getLikertGuideItems(question).map((guideItem) => (
              <div key={guideItem}>{guideItem}</div>
            ))
          ) : question.type === "percentage" ? (
            <span>{PERCENTAGE_GUIDE_TEXT}</span>
          ) : null}
        </div>
      ) : null}

      {question.type === "free_text" ? (
        <p className="mt-2 text-left text-[11px] text-gray-400">
          {questionValue.length}/{answerMaxLength}
        </p>
      ) : null}

      {errorMessage ? (
        <p className="mt-2 text-xs text-red-600">{errorMessage}</p>
      ) : null}
    </div>
  );
}

function FeedbackPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const giverId = searchParams?.get("feedbackGiverId") || "";
  const rawSurveyType = searchParams?.get("feedbackSurveyType");
  const feedbackToken = searchParams?.get("token")?.trim() || "";
  const surveyType: FeedbackSurveyType =
    rawSurveyType === "self" ? "self" : "peer";
  const isSelfMode = surveyType === "self";

  const [receiverId, setReceiverId] = useState("");
  const [activeTab, setActiveTab] = useState<FeedbackTab>("survey");
  const [selectedValuesQuestionId, setSelectedValuesQuestionId] = useState("");
  const [lastQuestionReceiver, setLastQuestionReceiver] = useState<
    string | null
  >(null);
  const [moduleStartTimes, setModuleStartTimes] = useState<ModuleStartTimes>({
    survey: null,
    values: null,
  });
  const [moduleSuccess, setModuleSuccess] = useState<ModuleSuccessState>({
    survey: false,
    values: false,
  });
  const [successOverlay, setSuccessOverlay] = useState<SuccessOverlayState>(
    createClosedSuccessOverlay,
  );
  const [linkTokenError, setLinkTokenError] =
    useState<FeedbackLinkTokenErrorState | null>(null);

  const queryClient = useQueryClient();
  const surveyForm = useForm<ModuleFormValues>({
    defaultValues: { answers: {}, finalComment: "" },
    mode: "onChange",
  });
  const valuesForm = useForm<ModuleFormValues>({
    defaultValues: { answers: {}, finalComment: "" },
    mode: "onChange",
  });

  const canQuery = !!giverId;
  const selfModeParam = isSelfMode ? surveyType : undefined;
  const canQueryQuestions =
    canQuery && !!receiverId && (!isSelfMode || receiverId === giverId);
  const feedbackQueryOptions = {
    refetchOnWindowFocus: false,
    // Link/token failures are terminal for the current URL, so repeating the
    // same request only creates noisy duplicate network calls.
    retry: false,
  } as const;

  const {
    data: receivers,
    isLoading: loadingReceivers,
    error: receiversError,
  } = useQuery<FeedbackReceiversResponse>({
    queryKey: ["feedbackReceivers", giverId, surveyType, feedbackToken],
    queryFn: () => getReceivers(giverId, selfModeParam, feedbackToken),
    enabled: canQuery,
    ...feedbackQueryOptions,
  });

  const {
    data: questionsResp,
    isLoading: loadingQuestions,
    error: questionsError,
  } = useQuery<QuestionsResponse>({
    queryKey: [
      "feedbackQuestions",
      giverId,
      receiverId,
      surveyType,
      feedbackToken,
    ],
    queryFn: () =>
      getQuestions(giverId, receiverId, selfModeParam, feedbackToken),
    enabled: canQueryQuestions,
    ...feedbackQueryOptions,
  });

  const modules = useMemo(
    () => normalizeQuestionsResponse(questionsResp),
    [questionsResp],
  );
  const surveyModule = modules.survey;
  const valuesModule = modules.values;
  const surveyQuestions = useMemo(
    () => sortQuestions(surveyModule.questions),
    [surveyModule.questions],
  );
  const valuesQuestions = useMemo(
    () => sortQuestions(valuesModule.questions),
    [valuesModule.questions],
  );
  const selectedValuesQuestion = useMemo(
    () =>
      valuesQuestions.find(
        (question) => question.question_id === selectedValuesQuestionId,
      ) || null,
    [selectedValuesQuestionId, valuesQuestions],
  );
  const selectedValuesQuestions = useMemo(
    () => (selectedValuesQuestion ? [selectedValuesQuestion] : []),
    [selectedValuesQuestion],
  );
  const surveyTabVisible = Boolean(
    surveyModule.available &&
      surveyModule.competency &&
      surveyQuestions.length > 0,
  );
  const valuesTabVisible = Boolean(
    valuesModule.available &&
      valuesModule.competency &&
      valuesQuestions.length > 0,
  );
  const preferredActiveTab = getPreferredActiveTab(
    surveyTabVisible,
    valuesTabVisible,
  );
  const resolvedActiveTab =
    activeTab === "survey"
      ? surveyTabVisible
        ? "survey"
        : preferredActiveTab
      : valuesTabVisible
        ? "values"
        : preferredActiveTab;
  const showTabSwitcher = surveyTabVisible && valuesTabVisible;
  const valuesAvailable = valuesModule.available;
  const activeModule =
    resolvedActiveTab === "survey" ? surveyModule : valuesModule;
  const activeQuestions =
    resolvedActiveTab === "survey" ? surveyQuestions : valuesQuestions;
  const feedbackReceivers = receivers?.feedback_receivers || [];
  const isIsy = receivers?.is_isy ?? false;
  const headerPartner: FeedbackHeaderPartner | undefined =
    giverId === "84883478-70b1-70c8-13da-3ae7bd90cbfe"
      ? "Akbank"
      : isIsy
        ? "İş Yatırım"
        : undefined;
  const answerFreeTextMaxLength = isIsy
    ? MAX_PULSE_FREE_TEXT
    : MAX_FEEDBACK_FREE_TEXT;
  const showGeneralCommentField = shouldShowGeneralCommentField(isIsy);
  const isAkbankMeetingSurvey =
    headerPartner === "Akbank" &&
    surveyModule.competency?.competency_id === akbankMeetingCompetencyId;
  const showSurveyGeneralComment =
    showGeneralCommentField && !isAkbankMeetingSurvey;
  const autoSelectedReceiverId = getAutoSelectedReceiverId({
    isSelfMode,
    isIsy,
    receivers: feedbackReceivers,
  });

  const requireAllSurveyAnswers = requiredAnswerCompetencyIds.has(
    surveyModule.competency?.competency_id ?? "",
  );
  const surveyAnswers = surveyForm.watch("answers");
  const isMeeting2027 = meeting2027Ids.has(surveyModule.competency?.competency_id ?? "")
    && surveyQuestions[0]?.scale_max === 5;
  const noMeeting = isMeeting2027 && surveyAnswers?.[surveyQuestions[0].question_id] === "1";
  useEffect(() => {
    if (!noMeeting) return;
    for (const q of surveyQuestions.slice(1)) {
      const field = `answers.${q.question_id}` as const;
      surveyForm.setValue(field, "", { shouldValidate: true });
    }
  }, [noMeeting, surveyForm, surveyQuestions]);
  const surveyFinalComment = surveyForm.watch("finalComment");
  const valuesAnswers = valuesForm.watch("answers");
  const valuesFinalComment = valuesForm.watch("finalComment");
  const selectedValuesAnswer = selectedValuesQuestionId
    ? valuesAnswers?.[selectedValuesQuestionId] || ""
    : "";
  const surveyHasAnsweredQuestion = hasAnyAnsweredFeedbackQuestion(
    surveyQuestions,
    surveyAnswers || {},
  );
  const valuesHasAnsweredQuestion = hasAnyAnsweredFeedbackQuestion(
    selectedValuesQuestions,
    valuesAnswers || {},
  );

  const applyModuleFormValues = (
    module: FeedbackTab,
    formValues: ModuleFormValues,
  ) => {
    if (module === "survey") {
      surveyForm.reset(formValues);
      return;
    }

    valuesForm.reset(formValues);
  };

  const resetAllForms = useCallback(() => {
    surveyForm.reset(createEmptyModuleFormValues());
    valuesForm.reset(createEmptyModuleFormValues());
    setSelectedValuesQuestionId("");
  }, [surveyForm, valuesForm]);

  useEffect(() => {
    setReceiverId("");
    setActiveTab("survey");
    setLastQuestionReceiver(null);
    setModuleStartTimes({ survey: null, values: null });
    setModuleSuccess({ survey: false, values: false });
    setSuccessOverlay(createClosedSuccessOverlay());
    setLinkTokenError(null);
    resetAllForms();
  }, [feedbackToken, resetAllForms, surveyType]);

  useEffect(() => {
    if (!autoSelectedReceiverId || receiverId === autoSelectedReceiverId)
      return;

    setReceiverId(autoSelectedReceiverId);
    setActiveTab("survey");
    setLastQuestionReceiver(null);
    setModuleStartTimes({ survey: null, values: null });
    setModuleSuccess({ survey: false, values: false });
    setSuccessOverlay(createClosedSuccessOverlay());
    resetAllForms();
  }, [autoSelectedReceiverId, receiverId, resetAllForms]);

  useEffect(() => {
    if (
      questionsResp?.feedback_receiver_id &&
      questionsResp.feedback_receiver_id !== lastQuestionReceiver
    ) {
      setLastQuestionReceiver(questionsResp.feedback_receiver_id);
      setActiveTab("survey");
      setModuleStartTimes({ survey: Date.now(), values: null });
      setModuleSuccess({ survey: false, values: false });
      setSuccessOverlay(createClosedSuccessOverlay());
      resetAllForms();
    }
  }, [lastQuestionReceiver, questionsResp, resetAllForms]);

  useEffect(() => {
    if (activeTab !== resolvedActiveTab) {
      setActiveTab(resolvedActiveTab);
    }
  }, [activeTab, resolvedActiveTab]);

  useEffect(() => {
    if (!selectedValuesQuestionId) return;

    const questionStillExists = valuesQuestions.some(
      (question) => question.question_id === selectedValuesQuestionId,
    );

    if (!questionStillExists) {
      setSelectedValuesQuestionId("");
    }
  }, [selectedValuesQuestionId, valuesQuestions]);

  useEffect(() => {
    if (!questionsResp || !receiverId || !activeModule.available) return;
    if (moduleStartTimes[activeTab] !== null) return;

    setModuleStartTimes((current) => ({
      ...current,
      [activeTab]: Date.now(),
    }));
  }, [
    activeModule.available,
    activeTab,
    moduleStartTimes,
    questionsResp,
    receiverId,
  ]);

  const handleModuleSubmitSuccess = (module: FeedbackTab) => {
    setModuleSuccess((current) => ({ ...current, [module]: true }));
    setSuccessOverlay({
      open: true,
      message: getSuccessCopy(module),
      module,
    });
    queryClient.invalidateQueries({
      queryKey: [
        "feedbackQuestions",
        giverId,
        receiverId,
        surveyType,
        feedbackToken,
      ],
    });
  };

  const handleIsySuccessCompletion = useCallback(() => {
    setSuccessOverlay(createClosedSuccessOverlay());
    if (questionsResp?.repeatable_self_survey && successOverlay.module === "survey") {
      resetAllForms();
      setModuleSuccess({ survey: false, values: false });
      setModuleStartTimes({ survey: Date.now(), values: null });
      setLinkTokenError(null);
      return;
    }
    setLinkTokenError({ code: "LINK_USED" });
  }, [questionsResp?.repeatable_self_survey, resetAllForms, successOverlay.module]);

  const handleSuccessOverlayClose = () => {
    if (isIsy) {
      handleIsySuccessCompletion();
      return;
    }

    const nextState = getStateAfterSuccessOverlayClose({
      receiverId,
      activeTab,
      lastQuestionReceiver,
      selectedValuesQuestionId,
      moduleStartTimes,
      successOverlay,
      forms: {
        survey: surveyForm.getValues(),
        values: valuesForm.getValues(),
      },
    });

    setReceiverId(nextState.receiverId);
    setActiveTab(nextState.activeTab);
    setLastQuestionReceiver(nextState.lastQuestionReceiver);
    setSelectedValuesQuestionId(nextState.selectedValuesQuestionId);
    setModuleStartTimes(nextState.moduleStartTimes);
    setSuccessOverlay(nextState.successOverlay);
    applyModuleFormValues("survey", nextState.forms.survey);
    applyModuleFormValues("values", nextState.forms.values);
  };

  useEffect(() => {
    if (!isIsy || !successOverlay.open) return;

    const timeoutId = window.setTimeout(() => {
      handleIsySuccessCompletion();
    }, ISY_SUCCESS_REDIRECT_DELAY_MS);

    return () => window.clearTimeout(timeoutId);
  }, [handleIsySuccessCompletion, isIsy, successOverlay.open]);

  const surveySubmitMutation = useMutation({
    mutationFn: submitSurvey,
    onSuccess: () => handleModuleSubmitSuccess("survey"),
    onError: (error) => {
      const tokenError = getFeedbackLinkTokenError(error);
      if (tokenError) {
        setLinkTokenError(tokenError);
        return;
      }

      toast.error(formatApiError(error, surveyQuestions));
    },
  });

  const valuesSubmitMutation = useMutation({
    mutationFn: submitSurvey,
    onSuccess: () => handleModuleSubmitSuccess("values"),
    onError: (error) => {
      const tokenError = getFeedbackLinkTokenError(error);
      if (tokenError) {
        setLinkTokenError(tokenError);
        return;
      }

      toast.error(formatApiError(error, selectedValuesQuestions));
    },
  });

  const handleReceiverChange = (value: string) => {
    setReceiverId(value);
    setActiveTab("survey");
    setLastQuestionReceiver(null);
    setModuleStartTimes({ survey: null, values: null });
    setModuleSuccess({ survey: false, values: false });
    setSuccessOverlay(createClosedSuccessOverlay());
    resetAllForms();

    if (giverId && canQuery) {
      queryClient.prefetchQuery({
        queryKey: [
          "feedbackQuestions",
          giverId,
          value,
          surveyType,
          feedbackToken,
        ],
        queryFn: () =>
          getQuestions(giverId, value, selfModeParam, feedbackToken),
        ...feedbackQueryOptions,
      });
    }
  };

  const buildBasePayload = (
    module: FeedbackTab,
    competencyId: string,
    answers: SubmitSurveyPayload["answers"],
  ): SubmitSurveyPayload => {
    const submitReceiverId = isSelfMode ? giverId : receiverId;

    const payload: SubmitSurveyPayload = {
      feedback_giver_id: giverId,
      feedback_receiver_id: submitReceiverId,
      competency_id: competencyId,
      feedback_module: module,
      answers,
      survey_type: surveyType,
      channel: "in_app",
      completion_time_seconds: getCompletionTimeSeconds(
        moduleStartTimes[module],
      ),
    };

    if (feedbackToken) {
      payload.token = feedbackToken;
    }

    return payload;
  };

  const handleSurveySubmit = (values: ModuleFormValues) => {
    if (!surveyModule.competency) return;
    if (!hasAnyAnsweredFeedbackQuestion(surveyQuestions, values.answers)) {
      toast.error("Lütfen ankette en az bir soru yanıtlayın.");
      return;
    }

    const submittedQuestions = isMeeting2027 && values.answers[surveyQuestions[0].question_id] === "1"
      ? surveyQuestions.slice(0, 1) : surveyQuestions;
    if (isMeeting2027 && submittedQuestions.some(q =>
      !hasAnsweredFeedbackQuestion(q, values.answers[q.question_id]))) {
      toast.error("Lütfen tüm soruları yanıtlayın.");
      return;
    }
    const validationMessage = validateSubmittedModuleAnswers(
      submittedQuestions,
      values.answers,
      answerFreeTextMaxLength,
      isAkbankMeetingSurvey,
      requireAllSurveyAnswers,
    );
    if (validationMessage) {
      toast.error(validationMessage);
      return;
    }

    const answers = buildFeedbackSubmitAnswers(submittedQuestions, values.answers);
    const payload = buildBasePayload(
      "survey",
      surveyModule.competency.competency_id,
      answers,
    );
    const generalComment = showSurveyGeneralComment
      ? getGeneralCommentPayloadValue(isIsy, values.finalComment)
      : undefined;

    if (generalComment) {
      payload.free_text_general = generalComment;
    }

    setModuleSuccess((current) => ({ ...current, survey: false }));
    surveySubmitMutation.mutate(payload);
  };

  const handleValuesSubmit = (values: ModuleFormValues) => {
    if (!valuesModule.competency) return;

    const validationMessage = validateOptionalModuleAnswers(
      selectedValuesQuestions,
      values.answers,
      answerFreeTextMaxLength,
    );
    if (validationMessage) {
      toast.error(validationMessage);
      return;
    }

    const answers = buildFeedbackSubmitAnswers(
      selectedValuesQuestions,
      values.answers,
      {
        omitEmpty: true,
      },
    );
    const payload = buildBasePayload(
      "values",
      valuesModule.competency.competency_id,
      answers,
    );

    setModuleSuccess((current) => ({ ...current, values: false }));
    valuesSubmitMutation.mutate(payload);
  };

  const receiversEmpty =
    !loadingReceivers && !receiversError && feedbackReceivers.length === 0;
  const singleReceiver =
    feedbackReceivers.length === 1 ? feedbackReceivers[0] : null;
  const showReceiverSection =
    !isIsy && (headerPartner !== "Akbank" || !singleReceiver);
  const showLoadingOverlay =
    loadingReceivers || (loadingQuestions && Boolean(receiverId));
  const shouldShowInitialLoadingScreen =
    canQuery &&
    !receiversError &&
    (!receivers ||
      (isIsy &&
        feedbackReceivers.length > 0 &&
        !questionsError &&
        (!receiverId || (loadingQuestions && !questionsResp))));
  const activeSubmitMutation =
    resolvedActiveTab === "survey"
      ? surveySubmitMutation
      : valuesSubmitMutation;
  const formDisabled =
    activeSubmitMutation.isPending ||
    loadingQuestions ||
    !receiverId ||
    !questionsResp;
  const surveySubmitDisabled =
    formDisabled ||
    !surveyModule.available ||
    !surveyModule.competency ||
    !surveyQuestions.length ||
    !surveyForm.formState.isValid ||
    !surveyHasAnsweredQuestion ||
    (requireAllSurveyAnswers && !noMeeting && surveyQuestions.some(q =>
      !hasAnsweredFeedbackQuestion(q, surveyAnswers?.[q.question_id]))) ||
    (isAkbankMeetingSurvey &&
      surveyQuestions.some(
        (question) =>
          isRequiredSurveyQuestion(question, isAkbankMeetingSurvey) &&
          !hasAnsweredFeedbackQuestion(
            question,
            surveyAnswers?.[question.question_id],
          ),
      ));
  const valuesSubmitDisabled =
    formDisabled ||
    !valuesAvailable ||
    !valuesModule.competency ||
    !selectedValuesQuestion ||
    isEmptyFeedbackAnswerValue(selectedValuesAnswer) ||
    !valuesHasAnsweredQuestion;
  const terminalLinkTokenError =
    getFeedbackLinkTokenError(questionsError) ||
    getFeedbackLinkTokenError(receiversError) ||
    linkTokenError;

  if (!giverId) {
    return (
      <FeedbackPageShell>
        <div className="relative z-10 mx-auto max-w-4xl space-y-6 px-3 py-10 text-center sm:px-4">
          <div className="flex justify-center">
            <Image
              src="/up.svg"
              alt="UP"
              width={80}
              height={80}
              className="h-16 w-auto sm:h-20"
            />
          </div>
          <div className="space-y-4 rounded-2xl border border-gray-200 bg-white/95 px-6 py-10 shadow-sm sm:px-10">
            <p className="text-lg font-semibold uppercase tracking-wide text-primary font-poppins">
              404
            </p>
            <h1 className="text-4xl text-title-black font-righteous sm:text-5xl">
              Geçersiz geri bildirim bağlantısı
            </h1>
            <p className="mx-auto max-w-2xl text-xl text-gray-700 font-poppins sm:text-2xl">
              Geçersiz link.
            </p>
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => router.push("/")}
                className="rounded-md bg-primary px-5 py-2 text-xl font-semibold text-white font-poppins shadow-sm transition-colors hover:bg-blue-700"
              >
                Ana sayfaya dön
              </button>
            </div>
          </div>
        </div>
      </FeedbackPageShell>
    );
  }

  if (terminalLinkTokenError) {
    return (
      <FeedbackLinkTokenErrorScreen
        error={terminalLinkTokenError}
        partner={headerPartner}
        isSelfMode={isSelfMode}
      />
    );
  }

  if (shouldShowInitialLoadingScreen) {
    return (
      <FeedbackPageShell>
        <FeedbackLoadingOverlay />
      </FeedbackPageShell>
    );
  }

  return (
    <FeedbackPageShell>
      {showLoadingOverlay ? <FeedbackLoadingOverlay /> : null}
      <div className="relative z-10 mx-auto max-w-6xl space-y-3 px-2 pb-28 pt-5 sm:px-4">
        <FeedbackPageHeader
          partner={headerPartner}
          isSelfMode={isSelfMode}
          hasSingleReceiver={Boolean(singleReceiver)}
        />

        <div className="space-y-4">
          {showReceiverSection ? (
            <section className="space-y-3 rounded-2xl border border-gray-200 bg-white px-5 py-[18px] shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-[15px] font-semibold text-title-black">
                  {isSelfMode || singleReceiver
                    ? "Değerlendirilen kişi"
                    : "Değerlendirilecek kişiyi seç"}
                </p>
                {loadingReceivers && (
                  <div className="h-4 w-20 animate-pulse rounded bg-primary/20" />
                )}
              </div>

              {receiversError && (
                <p className="text-sm text-red-600">
                  {formatApiError(receiversError)}
                </p>
              )}

              {receiversEmpty && (
                <p className="text-sm text-gray-500">
                  {isSelfMode
                    ? "Öz değerlendirme için kullanıcı bilgisi bulunamadı."
                    : "Şu anda değerlendirebileceğin kimse yok. Bir alıcı atanınca haber vereceğiz."}
                </p>
              )}

              {singleReceiver ? (
                <div className="rounded-[10px] border border-gray-300 bg-gray-50 px-4 py-3">
                  <p className="text-[15px] text-title-black">
                    {formatReceiverLabel(singleReceiver)}
                  </p>
                  {isSelfMode && (
                    <p className="mt-1 text-xs text-gray-500">
                      Öz değerlendirme modunda alıcı otomatik seçilir.
                    </p>
                  )}
                </div>
              ) : feedbackReceivers.length ? (
                <select
                  value={receiverId}
                  onChange={(event) => handleReceiverChange(event.target.value)}
                  disabled={!canQuery}
                  className="w-full rounded-[10px] border border-gray-300 bg-white px-[14px] py-[13px] text-[15px] text-title-black"
                >
                  <option value="">Seç...</option>
                  {feedbackReceivers.map((receiver) => (
                    <option
                      key={receiver.feedback_receiver_id}
                      value={receiver.feedback_receiver_id}
                    >
                      {formatReceiverLabel(receiver)}
                    </option>
                  ))}
                </select>
              ) : !receiversEmpty ? (
                <p className="text-sm text-gray-500">
                  Alıcılar burada görünecek.
                </p>
              ) : null}
            </section>
          ) : null}

          <section className="space-y-3">
            {!showReceiverSection && receiversError ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4">
                <p className="text-sm text-red-700">
                  {formatApiError(receiversError)}
                </p>
              </div>
            ) : null}

            {isIsy && receiversEmpty ? (
              <div className="rounded-2xl border border-gray-200 bg-white px-5 py-[18px] text-[14px] text-gray-500">
                Şu anda değerlendirebileceğin kimse yok. Bir alıcı atanınca
                haber vereceğiz.
              </div>
            ) : null}

            {!receiverId && (
              <div className="rounded-2xl border border-gray-200 bg-white px-5 py-[18px] text-[14px] text-gray-500">
                {isSelfMode
                  ? "Sorular hazırlanıyor. Öz değerlendirme alıcısı otomatik seçilecek."
                  : isIsy || singleReceiver
                    ? "Sorular hazırlanıyor. Değerlendirme alıcısı otomatik seçilecek."
                    : "Yetkinlik ve soruları görmek için bir alıcı seç."}
              </div>
            )}

            {questionsError && (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4">
                <p className="text-sm text-red-700">
                  {formatApiError(questionsError)}
                </p>
              </div>
            )}

            {questionsResp && receiverId ? (
              <div className="space-y-4">
                {showTabSwitcher ? (
                  <div className="flex rounded-xl bg-gray-100 p-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab("survey")}
                      className={`flex-1 rounded-[9px] border px-4 py-[9px] text-[13px] font-medium transition-all ${
                        resolvedActiveTab === "survey"
                          ? "border-gray-200 bg-white text-title-black shadow-sm"
                          : "border-transparent bg-transparent text-gray-500"
                      }`}
                    >
                      Anket Soruları
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("values")}
                      className={`flex-1 rounded-[9px] border px-4 py-[9px] text-[13px] font-medium transition-all ${
                        resolvedActiveTab === "values"
                          ? "border-gray-200 bg-white text-title-black shadow-sm"
                          : "border-transparent bg-transparent text-gray-500"
                      }`}
                    >
                      Davranış İlkeleri
                    </button>
                  </div>
                ) : null}

                {!surveyTabVisible && !valuesTabVisible ? (
                  <div className="rounded-2xl border border-gray-200 bg-white px-5 py-[18px] text-[14px] text-gray-500">
                    Bu kişi için gösterilebilecek değerlendirme modülü
                    bulunmuyor.
                  </div>
                ) : !activeModule.available ? (
                  <div className="rounded-2xl border border-gray-200 bg-white px-5 py-[18px] text-[14px] text-gray-500">
                    {resolvedActiveTab === "survey"
                      ? "Şu anda gösterilebilecek anket sorusu yok."
                      : "Bu kişi için davranış ilkeleri modülü bulunmuyor."}
                  </div>
                ) : !activeQuestions.length ? (
                  <div className="rounded-2xl border border-gray-200 bg-white px-5 py-[18px] text-[14px] text-gray-500">
                    {resolvedActiveTab === "survey"
                      ? "Anket soruları bulunamadı."
                      : "Davranış ilkeleri soruları bulunamadı."}
                  </div>
                ) : resolvedActiveTab === "survey" ? (
                  <form
                    id="survey-form"
                    className="space-y-4"
                    onSubmit={surveyForm.handleSubmit(handleSurveySubmit)}
                  >
                    {surveyQuestions.map((question, index) => {
                      const field = (
                        <QuestionField
                          key={question.question_id}
                          form={surveyForm}
                          module="survey"
                          question={question}
                          freeTextMaxLength={answerFreeTextMaxLength}
                          isAkbankMeetingSurvey={isAkbankMeetingSurvey}
                          required={requireAllSurveyAnswers && (!noMeeting || index === 0)}
                        />
                      );
                      if (!isMeeting2027 || index === 0) return field;
                      return (
                        <fieldset key={question.question_id} disabled={noMeeting}
                          className="min-w-0 disabled:opacity-50">
                          {field}
                        </fieldset>
                      );
                    })}

                    {showSurveyGeneralComment ? (
                      <div className="rounded-[14px] border border-gray-200 bg-white px-5 py-4">
                        <label className="block text-[12px] font-medium text-gray-500">
                          Eklemek istediğin not var mı?
                        </label>
                        <textarea
                          rows={4}
                          maxLength={MAX_FEEDBACK_FREE_TEXT}
                          className="mt-2 w-full rounded-[10px] border border-gray-200 bg-white px-3 py-2.5 text-sm text-title-black outline-none transition-colors focus:border-primary"
                          placeholder={optionalAnswerPlaceholder}
                          {...surveyForm.register("finalComment", {
                            maxLength: {
                              value: MAX_FEEDBACK_FREE_TEXT,
                              message: `En fazla ${MAX_FEEDBACK_FREE_TEXT} karakter.`,
                            },
                          })}
                        />
                        <p className="mt-2 text-[11px] text-gray-400">
                          {MAX_FEEDBACK_FREE_TEXT - surveyFinalComment.length}{" "}
                          karakter kaldı.
                        </p>
                        {surveyForm.formState.errors.finalComment?.message ? (
                          <p className="mt-2 text-xs text-red-600">
                            {surveyForm.formState.errors.finalComment.message}
                          </p>
                        ) : null}
                      </div>
                    ) : null}

                    <button
                      type="submit"
                      disabled={surveySubmitDisabled}
                      className={`w-full rounded-xl px-5 py-3.5 text-[15px] font-medium text-white transition-opacity ${
                        surveySubmitDisabled
                          ? "cursor-not-allowed bg-[#99BCFF]"
                          : "bg-primary hover:opacity-90"
                      }`}
                    >
                      {surveySubmitMutation.isPending
                        ? "Gönderiliyor..."
                        : isMeeting2027 ? "Gönder" : getSurveySubmitButtonLabel(isIsy)}
                    </button>
                  </form>
                ) : (
                  <form
                    id="values-form"
                    className="space-y-4"
                    onSubmit={valuesForm.handleSubmit(handleValuesSubmit)}
                  >
                    <div className="rounded-[14px] border border-gray-200 bg-white px-5 py-4">
                      <label
                        htmlFor="values-question-select"
                        className="block text-[12px] font-medium text-gray-500"
                      >
                        Davranış ilkesi seç
                      </label>
                      <select
                        id="values-question-select"
                        value={selectedValuesQuestionId}
                        onChange={(event) =>
                          setSelectedValuesQuestionId(event.target.value)
                        }
                        disabled={formDisabled || !valuesQuestions.length}
                        className="mt-2 w-full rounded-[10px] border border-gray-300 bg-white px-[14px] py-[13px] text-[15px] text-title-black"
                      >
                        <option value="">Seç...</option>
                        {valuesQuestions.map((question) => (
                          <option
                            key={question.question_id}
                            value={question.question_id}
                          >
                            {question.order}. {question.question_text}
                          </option>
                        ))}
                      </select>
                    </div>

                    {selectedValuesQuestion ? (
                      <QuestionField
                        key={selectedValuesQuestion.question_id}
                        form={valuesForm}
                        module="values"
                        question={selectedValuesQuestion}
                        freeTextMaxLength={answerFreeTextMaxLength}
                      />
                    ) : (
                      <div className="rounded-[14px] border border-dashed border-gray-200 bg-white px-5 py-4 text-[14px] text-gray-500">
                        Davranış ilkesini seçtikten sonra geri bildirimini
                        verebilirsin.
                      </div>
                    )}

                    {showGeneralCommentField ? (
                      <div className="rounded-[14px] border border-gray-200 bg-white px-5 py-4">
                        <label className="block text-[12px] font-medium text-gray-500">
                          Eklemek istediğin not var mı?
                        </label>
                        <textarea
                          rows={4}
                          maxLength={MAX_FEEDBACK_FREE_TEXT}
                          className="mt-2 w-full rounded-[10px] border border-gray-200 bg-white px-3 py-2.5 text-sm text-title-black outline-none transition-colors focus:border-primary"
                          placeholder={optionalAnswerPlaceholder}
                          {...valuesForm.register("finalComment", {
                            maxLength: {
                              value: MAX_FEEDBACK_FREE_TEXT,
                              message: `En fazla ${MAX_FEEDBACK_FREE_TEXT} karakter.`,
                            },
                          })}
                        />
                        <p className="mt-2 text-[11px] text-gray-400">
                          {MAX_FEEDBACK_FREE_TEXT - valuesFinalComment.length}{" "}
                          karakter kaldı.
                        </p>
                        {valuesForm.formState.errors.finalComment?.message ? (
                          <p className="mt-2 text-xs text-red-600">
                            {valuesForm.formState.errors.finalComment.message}
                          </p>
                        ) : null}
                      </div>
                    ) : null}

                    <button
                      type="submit"
                      disabled={valuesSubmitDisabled}
                      className={`w-full rounded-xl px-5 py-3.5 text-[15px] font-medium text-white transition-opacity ${
                        valuesSubmitDisabled
                          ? "cursor-not-allowed bg-[#9FD7C7]"
                          : "bg-[#0F6E56] hover:opacity-90"
                      }`}
                    >
                      {valuesSubmitMutation.isPending
                        ? "Gönderiliyor..."
                        : getSubmitButtonLabel("values")}
                    </button>
                  </form>
                )}
              </div>
            ) : null}
          </section>
        </div>
      </div>

      {successOverlay.open ? (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 px-5">
          <div className="w-full max-w-[360px] rounded-[18px] bg-white px-[22px] py-7 text-center shadow-xl">
            <div className="mx-auto mb-[14px] flex h-[52px] w-[52px] items-center justify-center rounded-full bg-emerald-100">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path
                  d="M5 13l4 4L19 7"
                  stroke="#16a34a"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <p className="mb-1.5 text-base font-semibold text-title-black">
              Gönderildi!
            </p>
            <p className="mb-5 text-[13px] leading-6 text-gray-500">
              {successOverlay.message}
            </p>
            <button
              type="button"
              onClick={handleSuccessOverlayClose}
              className="w-full rounded-[10px] bg-primary px-4 py-3 text-sm font-medium text-white transition-opacity hover:opacity-90"
            >
              Tamam
            </button>
          </div>
        </div>
      ) : null}
    </FeedbackPageShell>
  );
}

export default function FeedbackPage() {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <FeedbackPageContent />
    </QueryClientProvider>
  );
}
