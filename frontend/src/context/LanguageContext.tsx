import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';
import { useSelector } from 'react-redux';
import { selectuser } from '@/Feature/Userslice';

export type SupportedLanguage = 'en' | 'es' | 'hi' | 'pt' | 'zh' | 'fr';

export const LANGUAGES: { code: SupportedLanguage; label: string; flag: string }[] = [
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'es', label: 'Español', flag: '🇪🇸' },
  { code: 'hi', label: 'हिन्दी', flag: '🇮🇳' },
  { code: 'pt', label: 'Português', flag: '🇵🇹' },
  { code: 'zh', label: '中文', flag: '🇨🇳' },
  { code: 'fr', label: 'Français (Secured)', flag: '🇫🇷' },
];

export const TRANSLATIONS: Record<SupportedLanguage, Record<string, string>> = {
  en: {
    // Navigation
    internships: 'Internships',
    publicSpace: 'Public Space',
    resumeBuilder: 'Resume Builder',
    subscription: 'Subscription',
    jobs: 'Jobs',
    searchPlaceholder: 'Search opportunities...',
    searchButton: 'Search',
    loginWithGoogle: 'Continue with Google',
    logout: 'Logout',

    // Language Selector & Modal
    selectLanguage: 'Language',
    frenchOtpTitle: 'Security Verification for French Language',
    frenchOtpSubtitle: 'To switch the platform to French, a 6-digit verification code has been sent to your email address.',
    enterOtpPlaceholder: 'Enter 6-digit OTP',
    verifyAndApply: 'Verify & Switch to French',
    resendOtp: 'Resend OTP',
    cancel: 'Cancel',

    // Resume Builder Simple UI
    resumeTitle: 'Resume Builder',
    resumeSubtitle: 'Create your ATS-friendly resume. Verified by email OTP and ₹50 payment.',
    tabForm: '1. Enter Details',
    tabPreview: '2. Template & Preview',
    tabPayment: '3. Verify & Download (₹50)',
    tabHistory: '4. Saved Resumes',

    // Form Fields
    personalInfo: 'Personal Information',
    fullName: 'Full Name',
    email: 'Email Address',
    phone: 'Phone Number',
    location: 'City, Country',
    profilePhoto: 'Profile Photo',
    careerObjective: 'Career Objective',
    socialLinks: 'Social Profiles (LinkedIn, GitHub, Portfolio)',
    education: 'Education',
    addEducation: '+ Add Education',
    skills: 'Skills (comma separated)',
    experience: 'Work Experience & Internships',
    addExperience: '+ Add Experience',
    projects: 'Projects',
    addProject: '+ Add Project',
    certifications: 'Certifications',
    addCertification: '+ Add Certification',
    achievements: 'Achievements',
    addAchievement: '+ Add Achievement',
    languagesKnown: 'Languages Known',
    references: 'References',

    // Actions & Payment
    step1Otp: 'Step 1: Email Identity Verification',
    sendOtp: 'Send OTP to Email',
    otpVerifiedSuccess: 'Email identity verified!',
    step2Payment: 'Step 2: Razorpay Payment & PDF Download',
    payButton: 'Pay ₹50 with Razorpay & Download PDF',
    downloadPdf: 'Download Resume PDF',
    defaultBadge: 'Default Resume for Applications',
    setAsDefault: 'Set as Default',

    // Subscription
    subTitle: 'Subscription Plans',
    subSubtitle: 'Upgrade your account to unlock premium internship features and direct employer contact.',
    freePlan: 'Free Plan',
    bronzePlan: 'Bronze Plan',
    silverPlan: 'Silver Plan',
    goldPlan: 'Gold Plan',
    currentPlan: 'Current Plan',
    upgradeTo: 'Upgrade to',

    // Notifications
    languageChanged: 'Language updated successfully',
    errorInvalidOtp: 'Invalid OTP. Please check your email.',
  },

  es: {
    // Navigation
    internships: 'Pasantías',
    publicSpace: 'Espacio Público',
    resumeBuilder: 'Creador de Currículum',
    subscription: 'Suscripción',
    jobs: 'Empleos',
    searchPlaceholder: 'Buscar oportunidades...',
    searchButton: 'Buscar',
    loginWithGoogle: 'Continuar con Google',
    logout: 'Cerrar sesión',

    // Language Selector & Modal
    selectLanguage: 'Idioma',
    frenchOtpTitle: 'Verificación de Seguridad para Francés',
    frenchOtpSubtitle: 'Para cambiar la plataforma a francés, se ha enviado un código de verificación de 6 dígitos a su correo.',
    enterOtpPlaceholder: 'Ingrese OTP de 6 dígitos',
    verifyAndApply: 'Verificar y Cambiar a Francés',
    resendOtp: 'Reenviar OTP',
    cancel: 'Cancelar',

    // Resume Builder Simple UI
    resumeTitle: 'Creador de Currículum',
    resumeSubtitle: 'Crea tu currículum compatible con ATS. Verificado por correo OTP y pago de ₹50.',
    tabForm: '1. Ingresar Datos',
    tabPreview: '2. Plantilla y Vista Previa',
    tabPayment: '3. Verificar y Descargar (₹50)',
    tabHistory: '4. Currículums Guardados',

    // Form Fields
    personalInfo: 'Información Personal',
    fullName: 'Nombre Completo',
    email: 'Correo Electrónico',
    phone: 'Teléfono',
    location: 'Ciudad, País',
    profilePhoto: 'Foto de Perfil',
    careerObjective: 'Objetivo Profesional',
    socialLinks: 'Perfiles Sociales (LinkedIn, GitHub, Portafolio)',
    education: 'Educación',
    addEducation: '+ Agregar Educación',
    skills: 'Habilidades (separadas por comas)',
    experience: 'Experiencia Laboral y Pasantías',
    addExperience: '+ Agregar Experiencia',
    projects: 'Proyectos',
    addProject: '+ Agregar Proyecto',
    certifications: 'Certificaciones',
    addCertification: '+ Agregar Certificación',
    achievements: 'Logros',
    addAchievement: '+ Agregar Logro',
    languagesKnown: 'Idiomas Conocidos',
    references: 'Referencias',

    // Actions & Payment
    step1Otp: 'Paso 1: Verificación de Identidad por Correo',
    sendOtp: 'Enviar OTP al Correo',
    otpVerifiedSuccess: '¡Identidad verificada exitosamente!',
    step2Payment: 'Paso 2: Pago con Razorpay y Descarga PDF',
    payButton: 'Pagar ₹50 con Razorpay y Descargar PDF',
    downloadPdf: 'Descargar Currículum PDF',
    defaultBadge: 'Currículum Predeterminado para Solicitudes',
    setAsDefault: 'Establecer como Predeterminado',

    // Subscription
    subTitle: 'Planes de Suscripción',
    subSubtitle: 'Mejora tu cuenta para desbloquear funciones premium de pasantías y contacto directo con empleadores.',
    freePlan: 'Plan Gratuito',
    bronzePlan: 'Plan Bronce',
    silverPlan: 'Plan Plata',
    goldPlan: 'Plan Oro',
    currentPlan: 'Plan Actual',
    upgradeTo: 'Mejorar a',

    // Notifications
    languageChanged: 'Idioma actualizado correctamente',
    errorInvalidOtp: 'OTP inválido. Por favor revise su correo.',
  },

  hi: {
    // Navigation
    internships: 'इंटर्नशिप',
    publicSpace: 'पब्लिक स्पेस',
    resumeBuilder: 'रिज्यूमे मेकर',
    subscription: 'सब्सक्रिप्शन',
    jobs: 'नौकरियां',
    searchPlaceholder: 'अवसर खोजें...',
    searchButton: 'खोजें',
    loginWithGoogle: 'Google से लॉगिन करें',
    logout: 'लॉगआउट',

    // Language Selector & Modal
    selectLanguage: 'भाषा',
    frenchOtpTitle: 'फ्रेंच भाषा के लिए सुरक्षा सत्यापन',
    frenchOtpSubtitle: 'फ्रेंच भाषा चुनने के लिए, आपके पंजीकृत ईमेल पर 6-अंकों का OTP भेजा गया है।',
    enterOtpPlaceholder: '6-अंकों का OTP दर्ज करें',
    verifyAndApply: 'सत्यापित करें और फ्रेंच लागू करें',
    resendOtp: 'OTP पुनः भेजें',
    cancel: 'रद्द करें',

    // Resume Builder Simple UI
    resumeTitle: 'रिज्यूमे बिल्डर',
    resumeSubtitle: 'अपना पेशेवर ATS रिज्यूमे बनाएं। ईमेल OTP और ₹50 शुल्क द्वारा सत्यापित।',
    tabForm: '1. विवरण भरें',
    tabPreview: '2. पूर्वावलोकन और टेम्पलेट',
    tabPayment: '3. सत्यापित करें और डाउनलोड करें (₹50)',
    tabHistory: '4. सहेजे गए रिज्यूमे',

    // Form Fields
    personalInfo: 'व्यक्तिगत जानकारी',
    fullName: 'पूरा नाम',
    email: 'ईमेल पता',
    phone: 'फ़ोन नंबर',
    location: 'शहर, राज्य',
    profilePhoto: 'प्रोफ़ाइल फ़ोटो',
    careerObjective: 'करियर उद्देश्य',
    socialLinks: 'सोशल लिंक (LinkedIn, GitHub, पोर्टफोलियो)',
    education: 'शिक्षा',
    addEducation: '+ शिक्षा जोड़ें',
    skills: 'कौशल (कॉमा से अलग करें)',
    experience: 'कार्य अनुभव और इंटर्नशिप',
    addExperience: '+ अनुभव जोड़ें',
    projects: 'प्रोजेक्ट्स',
    addProject: '+ प्रोजेक्ट जोड़ें',
    certifications: 'प्रमाणपत्र',
    addCertification: '+ प्रमाणपत्र जोड़ें',
    achievements: 'उपलब्धियां',
    addAchievement: '+ उपलब्धि जोड़ें',
    languagesKnown: 'ज्ञात भाषाएं',
    references: 'संदर्भ (References)',

    // Actions & Payment
    step1Otp: 'चरण 1: ईमेल पहचान सत्यापन',
    sendOtp: 'ईमेल पर OTP भेजें',
    otpVerifiedSuccess: 'पहचान सत्यापित हुई!',
    step2Payment: 'चरण 2: Razorpay भुगतान और PDF डाउनलोड',
    payButton: '₹50 Razorpay से भुगतान करें और PDF प्राप्त करें',
    downloadPdf: 'रिज्यूमे PDF डाउनलोड करें',
    defaultBadge: 'आवेदन के लिए डिफ़ॉल्ट रिज्यूमे',
    setAsDefault: 'डिफ़ॉल्ट बनाएं',

    // Subscription
    subTitle: 'सब्सक्रिप्शन प्लान',
    subSubtitle: 'प्रीमियम इंटर्नशिप सुविधाओं और कंपनियों से सीधे संपर्क के लिए अपग्रेड करें।',
    freePlan: 'मुफ़्त प्लान',
    bronzePlan: 'ब्रॉन्ज प्लान',
    silverPlan: 'सिल्वर प्लान',
    goldPlan: 'गोल्ड प्लान',
    currentPlan: 'वर्तमान प्लान',
    upgradeTo: 'अपग्रेड करें',

    // Notifications
    languageChanged: 'भाषा सफलतापूर्वक बदली गई',
    errorInvalidOtp: 'अमान्य OTP। कृपया अपना ईमेल जांचें।',
  },

  pt: {
    // Navigation
    internships: 'Estágios',
    publicSpace: 'Espaço Público',
    resumeBuilder: 'Criador de Currículo',
    subscription: 'Assinatura',
    jobs: 'Vagas',
    searchPlaceholder: 'Pesquisar oportunidades...',
    searchButton: 'Buscar',
    loginWithGoogle: 'Continuar com Google',
    logout: 'Sair',

    // Language Selector & Modal
    selectLanguage: 'Idioma',
    frenchOtpTitle: 'Verificação de Segurança para Francês',
    frenchOtpSubtitle: 'Para alterar o idioma para francês, um código OTP de 6 dígitos foi enviado ao seu email.',
    enterOtpPlaceholder: 'Digite o OTP de 6 dígitos',
    verifyAndApply: 'Verificar e Mudar para Francês',
    resendOtp: 'Reenviar OTP',
    cancel: 'Cancelar',

    // Resume Builder Simple UI
    resumeTitle: 'Criador de Currículo',
    resumeSubtitle: 'Crie seu currículo compatível com ATS. Verificado por OTP e taxa de ₹50.',
    tabForm: '1. Inserir Dados',
    tabPreview: '2. Modelo e Prévia',
    tabPayment: '3. Verificar e Baixar (₹50)',
    tabHistory: '4. Currículos Salvos',

    // Form Fields
    personalInfo: 'Informações Pessoais',
    fullName: 'Nome Completo',
    email: 'E-mail',
    phone: 'Telefone',
    location: 'Cidade, País',
    profilePhoto: 'Foto de Perfil',
    careerObjective: 'Objetivo de Carreira',
    socialLinks: 'Redes Sociais (LinkedIn, GitHub, Portfólio)',
    education: 'Educação',
    addEducation: '+ Adicionar Educação',
    skills: 'Habilidades (separadas por vírgula)',
    experience: 'Experiência e Estágios',
    addExperience: '+ Adicionar Experiência',
    projects: 'Projetos',
    addProject: '+ Adicionar Projeto',
    certifications: 'Certificações',
    addCertification: '+ Adicionar Certificação',
    achievements: 'Conquistas',
    addAchievement: '+ Adicionar Conquista',
    languagesKnown: 'Idiomas',
    references: 'Referências',

    // Actions & Payment
    step1Otp: 'Passo 1: Verificação de Identidade por E-mail',
    sendOtp: 'Enviar OTP por E-mail',
    otpVerifiedSuccess: 'Identidade verificada com sucesso!',
    step2Payment: 'Passo 2: Pagamento Razorpay e Download PDF',
    payButton: 'Pagar ₹50 com Razorpay e Baixar PDF',
    downloadPdf: 'Baixar Currículo PDF',
    defaultBadge: 'Currículo Padrão para Candidaturas',
    setAsDefault: 'Definir como Padrão',

    // Subscription
    subTitle: 'Planos de Assinatura',
    subSubtitle: 'Atualize sua conta para ter acesso a estágios premium e contato direto com empregadores.',
    freePlan: 'Plano Grátis',
    bronzePlan: 'Plano Bronze',
    silverPlan: 'Plano Prata',
    goldPlan: 'Plano Ouro',
    currentPlan: 'Plano Atual',
    upgradeTo: 'Atualizar para',

    // Notifications
    languageChanged: 'Idioma alterado com sucesso',
    errorInvalidOtp: 'OTP inválido. Verifique sua caixa de entrada.',
  },

  zh: {
    // Navigation
    internships: '实习机会',
    publicSpace: '公共空间',
    resumeBuilder: '简历制作',
    subscription: '会员订阅',
    jobs: '招聘职位',
    searchPlaceholder: '搜索机会...',
    searchButton: '搜索',
    loginWithGoogle: '使用 Google 登录',
    logout: '登出',

    // Language Selector & Modal
    selectLanguage: '语言',
    frenchOtpTitle: '法语安全验证',
    frenchOtpSubtitle: '要将网站语言切换为法语，6位数字验证码已发送至您的注册邮箱。',
    enterOtpPlaceholder: '输入6位验证码',
    verifyAndApply: '验证并切换为法语',
    resendOtp: '重新发送验证码',
    cancel: '取消',

    // Resume Builder Simple UI
    resumeTitle: '简历制作工具',
    resumeSubtitle: '轻松创建符合 ATS 标准的专业简历。邮箱 OTP 验证与 ₹50 认证下载。',
    tabForm: '1. 填写信息',
    tabPreview: '2. 模板与预览',
    tabPayment: '3. 验证并下载 (₹50)',
    tabHistory: '4. 已保存简历',

    // Form Fields
    personalInfo: '个人信息',
    fullName: '姓名',
    email: '电子邮箱',
    phone: '联系电话',
    location: '所在城市',
    profilePhoto: '个人照片',
    careerObjective: '职业目标',
    socialLinks: '社交主页 (LinkedIn, GitHub, 作品集)',
    education: '教育经历',
    addEducation: '+ 添加教育',
    skills: '专业技能 (用逗号分隔)',
    experience: '工作经历与实习',
    addExperience: '+ 添加经历',
    projects: '项目经验',
    addProject: '+ 添加项目',
    certifications: '资格证书',
    addCertification: '+ 添加证书',
    achievements: '个人成就与荣誉',
    addAchievement: '+ 添加成就',
    languagesKnown: '掌握语言',
    references: '推荐人',

    // Actions & Payment
    step1Otp: '第 1 步：邮箱身份验证',
    sendOtp: '发送验证码至邮箱',
    otpVerifiedSuccess: '身份验证成功！',
    step2Payment: '第 2 步：Razorpay 支付并下载 PDF',
    payButton: '使用 Razorpay 支付 ₹50 并生成 PDF',
    downloadPdf: '下载简历 PDF',
    defaultBadge: '投递默认简历',
    setAsDefault: '设为默认',

    // Subscription
    subTitle: '订阅套餐',
    subSubtitle: '升级您的账户，获取优质实习推荐并直接联系雇主。',
    freePlan: '免费套餐',
    bronzePlan: '铜牌套餐',
    silverPlan: '银牌套餐',
    goldPlan: '金牌套餐',
    currentPlan: '当前套餐',
    upgradeTo: '升级至',

    // Notifications
    languageChanged: '语言已成功切换',
    errorInvalidOtp: '验证码无效，请检查您的邮箱。',
  },

  fr: {
    // Navigation
    internships: 'Stages',
    publicSpace: 'Espace Public',
    resumeBuilder: 'Créateur de CV',
    subscription: 'Abonnement',
    jobs: 'Emplois',
    searchPlaceholder: 'Rechercher des opportunités...',
    searchButton: 'Rechercher',
    loginWithGoogle: 'Continuer avec Google',
    logout: 'Se déconnecter',

    // Language Selector & Modal
    selectLanguage: 'Langue',
    frenchOtpTitle: 'Vérification de Sécurité pour le Français',
    frenchOtpSubtitle: 'Pour changer la langue en français, un code OTP à 6 chiffres a été envoyé à votre adresse e-mail.',
    enterOtpPlaceholder: 'Entrez le code OTP à 6 chiffres',
    verifyAndApply: 'Vérifier et Appliquer le Français',
    resendOtp: 'Renvoyer le code',
    cancel: 'Annuler',

    // Resume Builder Simple UI
    resumeTitle: 'Créateur de CV Professionnel',
    resumeSubtitle: 'Créez votre CV adapté aux ATS. Vérifié par e-mail OTP et paiement de ₹50.',
    tabForm: '1. Remplir les Détails',
    tabPreview: '2. Modèle & Aperçu',
    tabPayment: '3. Vérifier & Télécharger (₹50)',
    tabHistory: '4. CV Enregistrés',

    // Form Fields
    personalInfo: 'Informations Personnelles',
    fullName: 'Nom Complet',
    email: 'Adresse E-mail',
    phone: 'Numéro de Téléphone',
    location: 'Ville, Pays',
    profilePhoto: 'Photo de Profil',
    careerObjective: 'Objectif Professionnel',
    socialLinks: 'Liens Sociaux (LinkedIn, GitHub, Portfolio)',
    education: 'Formation & Diplômes',
    addEducation: '+ Ajouter Formation',
    skills: 'Compétences (séparées par virgules)',
    experience: 'Expériences & Stages',
    addExperience: '+ Ajouter Expérience',
    projects: 'Projets Réalisés',
    addProject: '+ Ajouter Projet',
    certifications: 'Certifications',
    addCertification: '+ Ajouter Certification',
    achievements: 'Distinctions & Réalisations',
    addAchievement: '+ Ajouter Réalisation',
    languagesKnown: 'Langues Maîtrisées',
    references: 'Références',

    // Actions & Payment
    step1Otp: 'Étape 1 : Vérification d\'Identité par E-mail',
    sendOtp: 'Envoyer l\'OTP par E-mail',
    otpVerifiedSuccess: 'Identité vérifiée avec succès !',
    step2Payment: 'Étape 2 : Paiement Razorpay et Téléchargement PDF',
    payButton: 'Payer ₹50 via Razorpay & Générer le PDF',
    downloadPdf: 'Télécharger le CV au format PDF',
    defaultBadge: 'CV par Défaut pour les Candidatures',
    setAsDefault: 'Définir comme Défaut',

    // Subscription
    subTitle: 'Formules d\'Abonnement',
    subSubtitle: 'Passez au niveau supérieur pour débloquer des stages exclusifs et contacter directement les recruteurs.',
    freePlan: 'Formule Gratuite',
    bronzePlan: 'Formule Bronze',
    silverPlan: 'Formule Argent',
    goldPlan: 'Formule Or',
    currentPlan: 'Formule Actuelle',
    upgradeTo: 'Passer à',

    // Notifications
    languageChanged: 'Langue modifiée avec succès',
    errorInvalidOtp: 'Code OTP invalide. Veuillez vérifier vos e-mails.',
  }
};

interface LanguageContextType {
  language: SupportedLanguage;
  t: (key: string) => string;
  changeLanguage: (lang: SupportedLanguage) => Promise<void>;
  showFrenchModal: boolean;
  setShowFrenchModal: (show: boolean) => void;
  frenchOtp: string;
  setFrenchOtp: (otp: string) => void;
  verifyFrenchOtp: () => Promise<void>;
  resendFrenchOtp: () => Promise<void>;
  isVerifying: boolean;
}

const LanguageContext = createContext<LanguageContextType>({} as any);

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const user = useSelector(selectuser);
  const [language, setLanguage] = useState<SupportedLanguage>('en');
  const [showFrenchModal, setShowFrenchModal] = useState(false);
  const [frenchOtp, setFrenchOtp] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  // Initialize from localStorage or user preference
  useEffect(() => {
    const saved = localStorage.getItem('internarea_language') as SupportedLanguage;
    if (saved && LANGUAGES.some(l => l.code === saved)) {
      setLanguage(saved);
    } else if (user?.email) {
      axios.get(`${API}/language/preference?email=${encodeURIComponent(user.email)}`)
        .then(res => {
          if (res.data.language && LANGUAGES.some(l => l.code === res.data.language)) {
            setLanguage(res.data.language);
            localStorage.setItem('internarea_language', res.data.language);
          }
        })
        .catch(() => {});
    }
  }, [user]);

  const t = (key: string): string => {
    return TRANSLATIONS[language]?.[key] || TRANSLATIONS['en']?.[key] || key;
  };

  const changeLanguage = async (targetLang: SupportedLanguage) => {
    if (targetLang === language) return;

    // Security check: If target is French ('fr'), send OTP and show modal
    if (targetLang === 'fr') {
      try {
        setIsVerifying(true);
        const email = user?.email || 'student@internarea.com';
        const res = await axios.post(`${API}/language/change`, {
          language: 'fr',
          fromLanguage: language,
          email
        });
        if (res.data.requiresOtp) {
          setShowFrenchModal(true);
          alert(res.data.message || 'OTP sent to your email for French verification.');
        }
      } catch (e: any) {
        alert(e.response?.data?.error || 'Failed to initiate French security verification.');
      } finally {
        setIsVerifying(false);
      }
      return;
    }

    // Direct change for other 5 languages
    try {
      const email = user?.email || 'student@internarea.com';
      await axios.post(`${API}/language/change`, {
        language: targetLang,
        fromLanguage: language,
        email
      });
      setLanguage(targetLang);
      localStorage.setItem('internarea_language', targetLang);
    } catch (e) {
      // Local fallback
      setLanguage(targetLang);
      localStorage.setItem('internarea_language', targetLang);
    }
  };

  const verifyFrenchOtp = async () => {
    if (!frenchOtp.trim()) {
      alert('Please enter the 6-digit OTP');
      return;
    }
    try {
      setIsVerifying(true);
      const email = user?.email || 'student@internarea.com';
      const res = await axios.post(`${API}/language/verify`, {
        email,
        otp: frenchOtp.trim()
      });
      if (res.data.verified) {
        setLanguage('fr');
        localStorage.setItem('internarea_language', 'fr');
        setShowFrenchModal(false);
        setFrenchOtp('');
        alert(res.data.message || 'Language changed to French successfully!');
      }
    } catch (err: any) {
      alert(err.response?.data?.error || 'Invalid OTP. Please check your email.');
    } finally {
      setIsVerifying(false);
    }
  };

  const resendFrenchOtp = async () => {
    try {
      setIsVerifying(true);
      const email = user?.email || 'student@internarea.com';
      const res = await axios.post(`${API}/language/change`, {
        language: 'fr',
        fromLanguage: language,
        email
      });
      alert(res.data.message || 'New OTP sent to your email.');
    } catch (e) {
      alert('Failed to resend OTP.');
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <LanguageContext.Provider
      value={{
        language,
        t,
        changeLanguage,
        showFrenchModal,
        setShowFrenchModal,
        frenchOtp,
        setFrenchOtp,
        verifyFrenchOtp,
        resendFrenchOtp,
        isVerifying
      }}
    >
      {children}

      {/* French Language OTP Verification Modal */}
      {showFrenchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-gray-200 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center space-x-3 mb-3">
              <span className="text-3xl">🇫🇷</span>
              <div>
                <h3 className="text-lg font-bold text-gray-900">{t('frenchOtpTitle')}</h3>
                <span className="text-[11px] bg-amber-100 text-amber-800 font-semibold px-2 py-0.5 rounded-full">
                  Security OTP Required
                </span>
              </div>
            </div>

            <p className="text-xs text-gray-600 mb-4 leading-relaxed">
              {t('frenchOtpSubtitle')}
            </p>

            <div className="mb-4">
              <input
                type="text"
                maxLength={6}
                value={frenchOtp}
                onChange={e => setFrenchOtp(e.target.value)}
                placeholder={t('enterOtpPlaceholder')}
                className="w-full text-center tracking-widest text-xl font-bold font-mono py-2.5 px-4 border-2 border-blue-600 rounded-xl focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-2">
              <button
                onClick={verifyFrenchOtp}
                disabled={isVerifying}
                className="w-full bg-blue-600 text-white font-bold py-2.5 rounded-xl hover:bg-blue-700 transition"
              >
                {isVerifying ? 'Verifying...' : t('verifyAndApply')}
              </button>

              <div className="flex justify-between items-center text-xs mt-1">
                <button
                  onClick={resendFrenchOtp}
                  disabled={isVerifying}
                  className="text-blue-600 hover:underline font-semibold"
                >
                  {t('resendOtp')}
                </button>
                <button
                  onClick={() => setShowFrenchModal(false)}
                  className="text-gray-500 hover:text-gray-800"
                >
                  {t('cancel')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
