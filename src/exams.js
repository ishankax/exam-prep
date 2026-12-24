import * as hccda from './banks/hccda-cloud-native.js';
import * as saaPractice from './banks/aws-saa-c03-practice.js';

// Built-in exams. weights are relative (they need not add to 100). passPct is the pass mark used for the scorecard.
// Exams without a bank get all their questions from AI generation.
export const EXAMS = {
  'hccda-cloud-native': {
    name: 'Huawei HCCDA-Cloud Native',
    vendor: 'Huawei Cloud',
    // shortcut: weights follow the 7 course chapters (Huawei does not publish domain weights), update if an outline appears.
    domains: {
      'Cloud Native Overview': 10, 'Containers': 15, 'Kubernetes': 25, 'Huawei Cloud Container Services': 15,
      'Microservice Architecture': 15, 'Istio and ASM': 10, 'Cloud Native DevSecOps': 10,
    },
    passPct: 60,
    level: 'Associate',
    bank: hccda,
    style: 'official', // short knowledge questions like Huawei's sample set, checked against the slides
    links: [
      ['Official certification page and sample questions (Huawei Talent)', 'https://edu.huaweicloud.com/intl/en-us/certification/cb915773267c461c84063fe32abdec38'],
      ['HCCDA-Cloud Native course', 'https://edu.huaweicloud.com/intl/en-us/certification/developer/2683609ddf404b00bcfb0479cdccdbda'],
    ],
  },
  'aws-saa-c03': {
    verify: true, // AI questions must quote the loaded official docs (materials) or are dropped
    name: 'AWS Certified Solutions Architect - Associate (SAA-C03)',
    vendor: 'AWS',
    links: [
      ['Official sample questions (PDF)', 'https://d1.awsstatic.com/training-and-certification/docs-sa-assoc/AWS-Certified-Solutions-Architect-Associate_Sample-Questions.pdf'],
      ['Exam page, exam guide and official practice question set', 'https://aws.amazon.com/certification/certified-solutions-architect-associate/'],
    ],
    domains: { 'Design Secure Architectures': 30, 'Design Resilient Architectures': 26, 'Design High-Performing Architectures': 24, 'Design Cost-Optimized Architectures': 20 },
    passPct: 72,
    level: 'Associate',
  },
  // Owner's private practice set, imported from a PDF (scripts/import-practice-pdf.mjs) with the PDF's own answers and
  // explanations, unchanged. keyOnly: always locked except for admins and access-key holders (Owner's decision, private
  // site); no AI questions, no shuffling.
  'aws-saa-c03-practice': {
    name: 'AWS SAA-C03 Practice Set',
    vendor: 'AWS',
    keyOnly: true,
    noAI: true,
    // Only the 1,018 original questions (Owner: no new questions). Mapped to the official domains by
    // scripts/map-practice.mjs; lessons (src/theory/aws-saa-c03-practice) and flashcards are original study aids.
    bank: { questions: [], flashcards: saaPractice.flashcards },
    domains: { 'Design Secure Architectures': 30, 'Design Resilient Architectures': 26, 'Design High-Performing Architectures': 24, 'Design Cost-Optimized Architectures': 20 },
    passPct: 72,
    level: 'Associate',
    links: [['Exam page and exam guide', 'https://aws.amazon.com/certification/certified-solutions-architect-associate/']],
  },
  'az-104': {
    verify: true, // AI questions must quote the loaded official docs (materials) or are dropped
    name: 'Microsoft Azure Administrator (AZ-104)',
    vendor: 'Microsoft Azure',
    links: [
      ['Certification page with the free Microsoft Learn practice assessment', 'https://learn.microsoft.com/en-us/credentials/certifications/azure-administrator/'],
    ],
    domains: { 'Manage Azure identities and governance': 22.5, 'Implement and manage storage': 17.5, 'Deploy and manage Azure compute resources': 22.5, 'Implement and manage virtual networking': 17.5, 'Monitor and maintain Azure resources': 12.5 },
    passPct: 70,
    level: 'Associate',
  },
  'cka': {
    verify: true,
    // The real CKA is a hands-on terminal exam; questions should test the commands and YAML you would actually use.
    promptNote: 'The real CKA is performance-based in a terminal. Write each question as a hands-on task: ask which exact kubectl/kubeadm/etcdctl/crictl command, flag or YAML field solves it, or which troubleshooting step finds the cause. Distractors are real commands or fields that are wrong for the task. Never put comments or explanations inside options.',
    name: 'Certified Kubernetes Administrator (CKA)',
    vendor: 'CNCF',
    links: [
      ['Exam page and curriculum (Linux Foundation)', 'https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/'],
      ['killer.sh CKA simulator (two sessions come with the exam)', 'https://killer.sh/cka'],
    ],
    domains: { 'Cluster Architecture, Installation and Configuration': 25, 'Workloads and Scheduling': 15, 'Services and Networking': 20, 'Storage': 10, 'Troubleshooting': 30 },
    passPct: 66,
    level: 'Professional',
  },
  'az-900': {
    verify: true, // AI questions must quote the loaded official docs (materials) or are dropped
    name: 'Microsoft Azure Fundamentals (AZ-900)',
    vendor: 'Microsoft Azure',
    links: [
      ['Certification page (Microsoft Learn)', 'https://learn.microsoft.com/en-us/credentials/certifications/azure-fundamentals/'],
      ['Free Microsoft Learn practice assessment', 'https://learn.microsoft.com/en-us/credentials/certifications/azure-fundamentals/practice/assessment?assessment-type=practice&assessmentId=23&practice-assessment-type=certification'],
    ],
    domains: { 'Describe cloud concepts': 27.5, 'Describe Azure architecture and services': 37.5, 'Describe Azure management and governance': 32.5 },
    passPct: 70,
    level: 'Foundational',
  },
  'ai-901': {
    verify: true, // AI questions must quote the loaded official docs (materials) or are dropped
    name: 'Microsoft Azure AI Fundamentals (AI-901)',
    vendor: 'Microsoft Azure',
    links: [
      ['Certification page (Microsoft Learn)', 'https://learn.microsoft.com/en-us/credentials/certifications/azure-ai-fundamentals/'],
      ['Free practice assessment on AI Skills Navigator (sign in)', 'https://aiskillsnavigator.microsoft.com/credentials/cert-83587e0a0754cfee561ade3e27d9fa1cdaf15ae03be52d2413b2b858d1b4eda4'],
    ],
    domains: { 'Identify AI concepts and capabilities': 42.5, 'Implement AI solutions by using Microsoft Foundry': 57.5 },
    passPct: 70,
    level: 'Foundational',
  },
  'dp-900': {
    verify: true, // AI questions must quote the loaded official docs (materials) or are dropped
    name: 'Microsoft Azure Data Fundamentals (DP-900)',
    vendor: 'Microsoft Azure',
    links: [
      ['Certification page (Microsoft Learn)', 'https://learn.microsoft.com/en-us/credentials/certifications/azure-data-fundamentals/'],
      ['Free Microsoft Learn practice assessment', 'https://learn.microsoft.com/en-us/credentials/certifications/azure-data-fundamentals/practice/assessment?assessment-type=practice&assessmentId=24&practice-assessment-type=certification'],
    ],
    domains: { 'Describe core data concepts': 27.5, 'Identify considerations for relational data on Azure': 22.5, 'Describe considerations for working with non-relational data on Azure': 17.5, 'Describe an analytics workload on Azure': 27.5 },
    passPct: 70,
    level: 'Foundational',
  },
  'az-305': {
    verify: true, // AI questions must quote the loaded official docs (materials) or are dropped
    name: 'Designing Microsoft Azure Infrastructure Solutions (AZ-305)',
    vendor: 'Microsoft Azure',
    links: [
      ['Exam AZ-305 page (Microsoft Learn)', 'https://learn.microsoft.com/en-us/credentials/certifications/exams/az-305/'],
      ['Free Microsoft Learn practice assessment', 'https://learn.microsoft.com/en-us/credentials/certifications/exams/az-305/practice/assessment?assessment-type=practice&assessmentId=15'],
    ],
    domains: { 'Design identity, governance, and monitoring solutions': 27.5, 'Design data storage solutions': 22.5, 'Design business continuity solutions': 17.5, 'Design infrastructure solutions': 32.5 },
    passPct: 70,
    level: 'Professional',
  },
  'az-400': {
    // AZ-400 retires on 1 Feb 2027 (successor AZ-401, in beta in Dec 2026).
    verify: true, // AI questions must quote the loaded official docs (materials) or are dropped
    name: 'Designing and Implementing Microsoft DevOps Solutions (AZ-400)',
    vendor: 'Microsoft Azure',
    links: [
      ['Certification page (Microsoft Certified: DevOps Engineer Expert)', 'https://learn.microsoft.com/en-us/credentials/certifications/devops-engineer/'],
      ['Free Microsoft Learn practice assessment', 'https://learn.microsoft.com/en-us/credentials/certifications/exams/az-400/practice/assessment?assessment-type=practice&assessmentId=56'],
    ],
    domains: { 'Design and implement processes and communications': 12.5, 'Design and implement a source control strategy': 12.5, 'Design and implement build and release pipelines': 52.5, 'Develop a security and compliance plan': 12.5, 'Implement an instrumentation strategy': 7.5 },
    passPct: 70,
    level: 'Professional',
  },
  'az-700': {
    verify: true, // AI questions must quote the loaded official docs (materials) or are dropped
    name: 'Designing and Implementing Microsoft Azure Networking Solutions (AZ-700)',
    vendor: 'Microsoft Azure',
    links: [
      ['Certification page (Azure Network Engineer Associate)', 'https://learn.microsoft.com/en-us/credentials/certifications/azure-network-engineer-associate/'],
      ['Free official practice assessment', 'https://aka.ms/AZ700-PA'],
      ['Exam AZ-700 study guide (skills measured)', 'https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-700'],
    ],
    domains: { 'Design and implement core networking infrastructure': 27.5, 'Design, implement, and manage connectivity services': 22.5, 'Design and implement application delivery services': 17.5, 'Design and implement private access to Azure services': 12.5, 'Design and implement Azure network security services': 17.5 },
    passPct: 70,
    level: 'Associate',
  },
  'ai-103': {
    verify: true, // AI questions must quote the loaded official docs (materials) or are dropped
    name: 'Developing AI Apps and Agents on Azure (AI-103)',
    vendor: 'Microsoft Azure',
    links: [
      ['Certification page (Azure AI Apps and Agents Developer Associate): study guide, exam sandbox, scheduling', 'https://learn.microsoft.com/en-us/credentials/certifications/azure-ai-apps-and-agents-developer-associate/'],
      ['Free official Microsoft practice assessment (AI Skills Navigator, sign-in)', 'https://aka.ms/AI103-PA'],
    ],
    domains: { 'Plan and manage an Azure AI solution': 27.5, 'Implement generative AI and agentic solutions': 32.5, 'Implement computer vision solutions': 12.5, 'Implement text analysis solutions': 12.5, 'Implement information extraction solutions': 12.5 },
    passPct: 70,
    level: 'Associate',
  },
  'ai-200': {
    verify: true, // AI questions must quote the loaded official docs (materials) or are dropped
    name: 'Developing AI Cloud Solutions on Azure (AI-200)',
    vendor: 'Microsoft Azure',
    links: [
      ['Certification page (Azure AI Cloud Developer Associate): study guide, exam sandbox, scheduling', 'https://learn.microsoft.com/en-us/credentials/certifications/azure-ai-cloud-developer-associate/'],
      ['Free official Microsoft practice assessment (AI Skills Navigator, sign-in)', 'https://aka.ms/AI200-PA'],
    ],
    domains: { 'Develop containerized solutions on Azure': 22.5, 'Develop AI solutions by using Azure data management services': 27.5, 'Connect to and consume Azure services': 22.5, 'Secure, monitor, and troubleshoot Azure solutions': 22.5 },
    passPct: 70,
    level: 'Associate',
  },
  'sc-500': {
    verify: true, // AI questions must quote the loaded official docs (materials) or are dropped
    name: 'Microsoft Cloud and AI Security Engineer Associate (SC-500)',
    vendor: 'Microsoft Azure',
    links: [
      ['Certification page (exam SC-500, replaces the retired AZ-500)', 'https://learn.microsoft.com/en-us/credentials/certifications/cloud-and-ai-security-engineer-associate/'],
      ['Free official practice assessment (AI Skills Navigator, sign-in required)', 'https://aka.ms/SC500-PA'],
    ],
    domains: { 'Manage identity, access, and governance': 22.5, 'Secure storage, databases, and networking': 27.5, 'Secure compute': 22.5, 'Manage and monitor security posture': 22.5 },
    passPct: 70,
    level: 'Associate',
  },
  'aws-clf-c02': {
    verify: true, // AI questions must quote the loaded official docs (materials) or are dropped
    name: 'AWS Certified Cloud Practitioner (CLF-C02)',
    vendor: 'AWS',
    links: [
      ['Exam page and exam guide', 'https://aws.amazon.com/certification/certified-cloud-practitioner/'],
      ['Official exam prep plan with the free Official Practice Question Set (AWS Skill Builder)', 'https://skillbuilder.aws/category/exam-prep/cloud-practitioner-foundational-CLF-C02'],
    ],
    domains: { 'Cloud Concepts': 24, 'Security and Compliance': 30, 'Cloud Technology and Services': 34, 'Billing, Pricing, and Support': 12 },
    passPct: 70,
    level: 'Foundational',
  },
  'aws-dva-c03': {
    verify: true, // AI questions must quote the loaded official docs (materials) or are dropped
    name: 'AWS Certified Developer - Associate (DVA-C03)',
    vendor: 'AWS',
    links: [
      ['Exam page, exam guide and official practice question set', 'https://aws.amazon.com/certification/certified-developer-associate/'],
      ['Official exam prep on AWS Skill Builder (practice question set, sign-in)', 'https://skillbuilder.aws/category/exam-prep/developer-associate-DVA-C03'],
    ],
    domains: { 'Development with AWS Services': 30, 'Security': 26, 'Testing and Deployment': 22, 'Troubleshooting and Optimization': 22 },
    passPct: 72,
    level: 'Associate',
  },
  'aws-soa-c03': {
    verify: true, // AI questions must quote the loaded official docs (materials) or are dropped
    name: 'AWS Certified CloudOps Engineer - Associate (SOA-C03)',
    vendor: 'AWS',
    links: [
      ['Exam page and exam guide', 'https://aws.amazon.com/certification/certified-cloudops-engineer-associate/'],
      ['Official practice question set and exam prep (AWS Skill Builder)', 'https://skillbuilder.aws/category/exam-prep/cloudops-engineer-associate-SOA-C03'],
      ['Exam guide (PDF)', 'https://d1.awsstatic.com/onedam/marketing-channels/website/aws/en_US/certification/approved/pdfs/docs-cloudops-associate/AWS-Certified-CloudOps-Engineer-Associate_Exam-Guide.pdf'],
    ],
    domains: { 'Monitoring, Logging, Analysis, Remediation, and Performance Optimization': 22, 'Reliability and Business Continuity': 22, 'Deployment, Provisioning, and Automation': 22, 'Security and Compliance': 16, 'Networking and Content Delivery': 18 },
    passPct: 72,
    level: 'Associate',
  },
  'ckad': {
    verify: true,
    // The real CKAD is a hands-on terminal exam; questions should test the commands and YAML you would actually use.
    promptNote: 'The real CKAD is performance-based in a terminal. Write each question as a hands-on task: ask which exact kubectl/helm command, flag or YAML field solves it, or which debugging step finds the cause. Distractors are real commands or fields that are wrong for the task. Never put comments or explanations inside options.',
    name: 'Certified Kubernetes Application Developer (CKAD)',
    vendor: 'CNCF',
    links: [
      ['Exam page and curriculum (Linux Foundation)', 'https://training.linuxfoundation.org/certification/certified-kubernetes-application-developer-ckad/'],
      ['killer.sh CKAD simulator (two sessions come with the exam)', 'https://killer.sh/ckad'],
    ],
    domains: { 'Application Design and Build': 20, 'Application Deployment': 20, 'Application Observability and Maintenance': 15, 'Application Environment, Configuration and Security': 25, 'Services and Networking': 20 },
    passPct: 66,
    level: 'Associate',
  },
  'cks': {
    verify: true,
    // The real CKS is a hands-on terminal exam; questions should test the commands and YAML you would actually use.
    promptNote: 'The real CKS is performance-based in a terminal. Write each question as a hands-on security task: ask which exact kubectl command, manifest field, admission or audit policy setting, AppArmor/seccomp profile or tool invocation (kubesec, kube-linter, cosign, falco) solves it, or which step finds the cause. Distractors are real commands or fields that are wrong for the task. Never put comments or explanations inside options.',
    name: 'Certified Kubernetes Security Specialist (CKS)',
    vendor: 'CNCF',
    links: [
      ['Exam page and curriculum (Linux Foundation)', 'https://training.linuxfoundation.org/certification/certified-kubernetes-security-specialist/'],
      ['killer.sh CKS simulator (two sessions come with the exam)', 'https://killer.sh/cks'],
    ],
    domains: { 'Cluster Setup': 15, 'Cluster Hardening': 15, 'System Hardening': 10, 'Minimize Microservice Vulnerabilities': 20, 'Supply Chain Security': 20, 'Monitoring, Logging and Runtime Security': 20 },
    passPct: 67,
    level: 'Professional',
  },
  'terraform-004': {
    verify: true,
    name: 'HashiCorp Certified: Terraform Associate (004)',
    vendor: 'HashiCorp',
    // HashiCorp publishes no domain weights or pass mark: weights follow the number of sub-objectives per objective.
    links: [
      ['Certification page (HashiCorp)', 'https://developer.hashicorp.com/certifications/terraform-associate'],
      ['Official sample questions', 'https://developer.hashicorp.com/terraform/tutorials/certification-004/associate-questions-004'],
      ['Exam content list', 'https://developer.hashicorp.com/terraform/tutorials/certification-004/associate-review-004'],
    ],
    domains: { 'Infrastructure as Code (IaC) with Terraform': 3, 'Terraform fundamentals': 4, 'Core Terraform workflow': 7, 'Terraform configuration': 8, 'Terraform modules': 4, 'Terraform state management': 4, 'Maintain infrastructure with Terraform': 3, 'HCP Terraform': 4 },
    passPct: 70,
    level: 'Associate',
  },
  'gcp-ace': {
    verify: true,
    name: 'Google Cloud Associate Cloud Engineer',
    vendor: 'Google Cloud',
    // Google publishes no pass mark; 70 is a practice target.
    links: [
      ['Certification page, exam guide and registration', 'https://cloud.google.com/learn/certification/cloud-engineer'],
      ['Official sample questions (Google Forms)', 'https://docs.google.com/forms/d/e/1FAIpQLSfexWKtXT2OSFJ-obA4iT3GmzgiOCGvjrT9OfxilWC1yPtmfQ/viewform'],
    ],
    domains: { 'Setting up a cloud solution environment': 20, 'Planning and implementing a cloud solution': 30, 'Ensuring the successful operation of a cloud solution': 30, 'Configuring access and security': 20 },
    passPct: 70,
    level: 'Associate',
  },
  'hcia-datacom': {
    verify: true, // AI questions must quote the loaded Huawei documentation (materials) or are dropped
    name: 'Huawei HCIA-Datacom (H12-811)',
    vendor: 'Huawei Cloud',
    // Weights are exact: the official HCIA-Datacom V1.0 exam outline (Huawei Talent, 18 Apr 2020) lists exact percentages.
    // A V2.0 route (H12-811_V2.0) is reported for 2026, but Huawei's V2.0 outline is not public: confirm the weights when it is.
    links: [
      ['HCIA-Datacom exam outline (Huawei Talent PDF: exam code, 90 minutes, pass 600/1000, weights)', 'https://apigw-04.huawei.com/api/talentcommon/servlet/ignoreDownload?X-HW-ID=com.huawei.prm.talent&attachmentMask=egJrgmQ6RsHLM2y6po34bg%3D%3D&attachmentType=AttachmentTalent&dlType=Attachment&verify=Xc%20WrBIahyx%207vZZ4TUiyWH88CZ9iBkc9ToA81pKITw%3D&x-appId=com.huawei.prm.talent&x-subAppId=talent_ubms_msa'],
      ['Release notice for Huawei Certification HCIA-Datacom (Huawei Enterprise Support Community)', 'https://forum.huawei.com/enterprise/intl/en/thread/release-notice-for-huawei-certification-hcia-datacom-v1-0-english-version/667234230876389377?blogId=667234230876389377'],
      ['Huawei IP Encyclopedia (free official explainers for every topic)', 'https://info.support.huawei.com/info-finder/encyclopedia/en/index.html'],
    ],
    domains: {
      'Data communication and network basics': 8,
      'Build an IP network with interconnection and interworking': 27,
      'Ethernet switching network construction': 28,
      'Cyber security infrastructure and network access': 8,
      'Network services and applications': 5,
      'WLAN basics': 10,
      'WAN basics': 3,
      'Network management and O&M': 3,
      'IPv6 basics': 5,
      'SDN and automation basics': 3,
    },
    passPct: 60,
    level: 'Associate',
  },
  'gcp-pca': {
    verify: true,
    name: 'Google Cloud Professional Cloud Architect',
    vendor: 'Google Cloud',
    // Google publishes no pass mark; 70 is a practice target. The real exam adds 2 case studies.
    links: [
      ['Certification page, exam guide and case studies', 'https://cloud.google.com/learn/certification/cloud-architect'],
      ['Official sample questions (Google Forms)', 'https://docs.google.com/forms/d/e/1FAIpQLSf54f7FbtSJcXUY6-DUHfBG31jZ3pujgb8-a5io_9biJsNpqg/viewform'],
    ],
    domains: { 'Designing and planning a cloud solution architecture': 25, 'Managing and provisioning a cloud solution infrastructure': 17.5, 'Designing for security and compliance': 17.5, 'Analyzing and optimizing technical and business processes': 15, 'Managing implementation': 12.5, 'Ensuring solution and operations excellence': 12.5 },
    passPct: 70,
    level: 'Professional',
  },
  'hcia-cloud-service': {
    verify: true, // AI questions must quote the loaded Huawei Cloud documentation (materials) or are dropped
    name: 'Huawei HCIA-Cloud Service (H13-811)',
    vendor: 'Huawei Cloud',
    // Weights are the exact percentages of the HCIA-Cloud Service V3.0 exam outline (Huawei). The exam is now sold as V3.5
    // (H13-811_V3.5); its outline is not public, so confirm the weights when it is.
    links: [
      ['Huawei Cloud certification and training (HCIA / HCIP Cloud Service)', 'https://edu.huaweicloud.com/intl/en-us/certification'],
      ['HCIA-Cloud Service lab guide (Huawei PDF)', 'https://res-static.hc-cdn.cn/cloudbu-site/intl/en-us/HCEDU/Certification%20Materials/HCIA-CloudServiceV3.0LabGuide.pdf'],
      ['Huawei Cloud Help Center (official product documentation)', 'https://support.huaweicloud.com/intl/en-us/index.html'],
    ],
    domains: {
      'Cloud Computing Basics': 14,
      'HUAWEI CLOUD Overview': 7,
      'Compute Cloud Services': 21,
      'Network Cloud Services': 21,
      'Storage Cloud Services': 18,
      'Database, Security, CDN, and EI Services': 10,
      'HUAWEI CLOUD O&M Basics': 9,
    },
    passPct: 60,
    level: 'Associate',
  },
  'hcip-cloud-architect': {
    verify: true, // AI questions must quote the loaded Huawei Cloud documentation (materials) or are dropped
    name: 'Huawei HCIP-Cloud Service Solutions Architect (H13-821)',
    vendor: 'Huawei Cloud',
    // Weights are from Huawei's V3.0 change table in its pre-release notice (5/50/30/10/5). The 600/1000 pass mark and the
    // 90-minute length are as published for H13-821. Huawei's exam-outline PDF is not public: confirm if a newer version appears.
    links: [
      ['Huawei Cloud certification and training (HCIA / HCIP Cloud Service)', 'https://edu.huaweicloud.com/intl/en-us/certification'],
      ['Release notice for HCIP-Cloud Service Solutions Architect (Huawei Enterprise Support Community)', 'https://forum.huawei.com/enterprise/intl/en/release-notice-for-the-huawei-certification-hcip-cloud-service-solutions-architect-v1-0-english-version/thread/517511-911?isInitURL=true'],
      ['Huawei Cloud Well-Architected Framework (official PDF)', 'https://support.huaweicloud.com/intl/en-us/usermanual-architecture/Well-Architected%20Framework%20(WAF).pdf'],
      ['Huawei Cloud Help Center (official product documentation)', 'https://support.huaweicloud.com/intl/en-us/index.html'],
    ],
    domains: {
      'Enterprise Application Architectures and Cloud Technologies': 5,
      'Traditional Application On-Cloud Architecture Design': 50,
      'Cloud Native Application Architecture Design': 30,
      'Huawei Cloud O&M Solutions': 10,
      'Huawei Cloud Innovations and Solutions': 5,
    },
    passPct: 60,
    level: 'Professional',
  },
};
