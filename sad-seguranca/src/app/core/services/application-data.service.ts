import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { ApplicationRisk } from '../models/application-risk.model';
import { ClusterProfile, StatisticalSummary } from '../models/analytics.model';
import { AnalyticsEngineService } from './analytics-engine.service';
import { DecisionSupportService } from './decision-support.service';

@Injectable({
  providedIn: 'root'
})
export class ApplicationDataService {

  // Catálogo base de 8 aplicações corporativas representativas
  private readonly defaultApplications: ApplicationRisk[] = [
    {
      id: 'APP-001',
      name: 'Portal do Cliente B2C',
      category: 'Web / E-commerce',
      description: 'Portal público para clientes realizarem compras, cadastro e transações de autoatendimento.',
      criticalVulnerabilities: 5,
      totalVulnerabilities: 21,
      businessCriticality: 'VITAL',
      internetExposed: true,
      incidentHistory: 2,
      userCount: 85000,
      daysSinceLastAudit: 210,
      dataSensitivity: 'RESTRITO_LGPD',
      rpiScore: 0,
      clusterId: 0,
      clusterName: '',
      clusterColor: '',
      priorityLevel: 'P1',
      priorityLabel: '',
      triggeredRules: [],
      keyFactors: [],
      recommendedActions: []
    },
    {
      id: 'APP-002',
      name: 'Gateway de Pagamentos & Cobrança',
      category: 'Fintech / Transacional',
      description: 'Microserviço transacional de processamento e liquidação de cartões de crédito e PIX.',
      criticalVulnerabilities: 3,
      totalVulnerabilities: 12,
      businessCriticality: 'VITAL',
      internetExposed: true,
      incidentHistory: 1,
      userCount: 45000,
      daysSinceLastAudit: 45,
      dataSensitivity: 'CONFIDENCIAL',
      rpiScore: 0,
      clusterId: 0,
      clusterName: '',
      clusterColor: '',
      priorityLevel: 'P1',
      priorityLabel: '',
      triggeredRules: [],
      keyFactors: [],
      recommendedActions: []
    },
    {
      id: 'APP-003',
      name: 'ERP Corporativo (SAP/Core)',
      category: 'ERP / Gestão',
      description: 'Sistema central de gestão financeira, faturamento fiscal, contabilidade e suprimentos.',
      criticalVulnerabilities: 2,
      totalVulnerabilities: 18,
      businessCriticality: 'VITAL',
      internetExposed: false,
      incidentHistory: 0,
      userCount: 2800,
      daysSinceLastAudit: 195,
      dataSensitivity: 'CONFIDENCIAL',
      rpiScore: 0,
      clusterId: 1,
      clusterName: '',
      clusterColor: '',
      priorityLevel: 'P2',
      priorityLabel: '',
      triggeredRules: [],
      keyFactors: [],
      recommendedActions: []
    },
    {
      id: 'APP-004',
      name: 'API de Parceiros Comerciais (B2B)',
      category: 'Integrações / APIs',
      description: 'Barramento de serviços para intercâmbio de pedidos e catálogo com revendedores externos.',
      criticalVulnerabilities: 1,
      totalVulnerabilities: 9,
      businessCriticality: 'ALTA',
      internetExposed: true,
      incidentHistory: 1,
      userCount: 1500,
      daysSinceLastAudit: 90,
      dataSensitivity: 'CONFIDENCIAL',
      rpiScore: 0,
      clusterId: 0,
      clusterName: '',
      clusterColor: '',
      priorityLevel: 'P2',
      priorityLabel: '',
      triggeredRules: [],
      keyFactors: [],
      recommendedActions: []
    },
    {
      id: 'APP-005',
      name: 'Sistema de RH & Folha de Pagamento',
      category: 'Gestão de Pessoas',
      description: 'Software de departamento pessoal contendo dados bancários, CPF, saúde e remunerações dos funcionários.',
      criticalVulnerabilities: 0,
      totalVulnerabilities: 14,
      businessCriticality: 'MEDIA',
      internetExposed: false,
      incidentHistory: 0,
      userCount: 320,
      daysSinceLastAudit: 120,
      dataSensitivity: 'RESTRITO_LGPD',
      rpiScore: 0,
      clusterId: 1,
      clusterName: '',
      clusterColor: '',
      priorityLevel: 'P3',
      priorityLabel: '',
      triggeredRules: [],
      keyFactors: [],
      recommendedActions: []
    },
    {
      id: 'APP-006',
      name: 'Data Lake & BI Corporativo',
      category: 'Analytics / Decisão',
      description: 'Repositório de dados analíticos agregados para geração de relatórios de diretoria.',
      criticalVulnerabilities: 0,
      totalVulnerabilities: 8,
      businessCriticality: 'MEDIA',
      internetExposed: false,
      incidentHistory: 0,
      userCount: 180,
      daysSinceLastAudit: 310,
      dataSensitivity: 'INTERNO',
      rpiScore: 0,
      clusterId: 1,
      clusterName: '',
      clusterColor: '',
      priorityLevel: 'P3',
      priorityLabel: '',
      triggeredRules: [],
      keyFactors: [],
      recommendedActions: []
    },
    {
      id: 'APP-007',
      name: 'Sistema Legado de Almoxarifado',
      category: 'Operacional / Legado',
      description: 'Aplicação legada interna em rede fechada para controle físico de peças e materiais.',
      criticalVulnerabilities: 1,
      totalVulnerabilities: 16,
      businessCriticality: 'BAIXA',
      internetExposed: false,
      incidentHistory: 0,
      userCount: 45,
      daysSinceLastAudit: 400,
      dataSensitivity: 'PUBLICO',
      rpiScore: 0,
      clusterId: 2,
      clusterName: '',
      clusterColor: '',
      priorityLevel: 'P4',
      priorityLabel: '',
      triggeredRules: [],
      keyFactors: [],
      recommendedActions: []
    },
    {
      id: 'APP-008',
      name: 'Wiki & Base de Conhecimento Interna',
      category: 'Colaboração',
      description: 'Portal interno para documentação de processos operacionais e manuais de treinamento.',
      criticalVulnerabilities: 0,
      totalVulnerabilities: 3,
      businessCriticality: 'BAIXA',
      internetExposed: false,
      incidentHistory: 0,
      userCount: 950,
      daysSinceLastAudit: 60,
      dataSensitivity: 'PUBLICO',
      rpiScore: 0,
      clusterId: 2,
      clusterName: '',
      clusterColor: '',
      priorityLevel: 'P4',
      priorityLabel: '',
      triggeredRules: [],
      keyFactors: [],
      recommendedActions: []
    }
  ];

  private applicationsSubject = new BehaviorSubject<ApplicationRisk[]>([]);
  public applications$: Observable<ApplicationRisk[]> = this.applicationsSubject.asObservable();

  private centroidsSubject = new BehaviorSubject<number[][]>([]);
  public centroids$: Observable<number[][]> = this.centroidsSubject.asObservable();

  private clusterProfilesSubject = new BehaviorSubject<ClusterProfile[]>([]);
  public clusterProfiles$: Observable<ClusterProfile[]> = this.clusterProfilesSubject.asObservable();

  private summarySubject = new BehaviorSubject<StatisticalSummary | null>(null);
  public summary$: Observable<StatisticalSummary | null> = this.summarySubject.asObservable();

  constructor(
    private analyticsEngine: AnalyticsEngineService,
    private decisionSupport: DecisionSupportService
  ) {
    this.initializePortfolio();
  }

  public initializePortfolio(): void {
    // 1. Executa o algoritmo K-Means para encontrar os centróides da carteira
    const kMeansResult = this.analyticsEngine.runKMeans(this.defaultApplications, 3);
    const centroids = kMeansResult.centroids;
    this.centroidsSubject.next(centroids);

    // 2. Avalia cada aplicação com o motor híbrido (WSM + Cluster + Regras)
    const evaluatedApps = this.defaultApplications.map(app => 
      this.decisionSupport.evaluateApplication(app, centroids)
    );

    // 3. Ordena pelo RPI decrescente (Ranking)
    evaluatedApps.sort((a, b) => b.rpiScore - a.rpiScore);

    this.applicationsSubject.next(evaluatedApps);

    // 4. Calcula e atualiza resumos estatísticos e perfis de clusters
    this.updateAggregates(evaluatedApps, centroids);
  }

  public getApplications(): ApplicationRisk[] {
    return this.applicationsSubject.getValue();
  }

  public getApplicationById(id: string): ApplicationRisk | undefined {
    return this.getApplications().find(a => a.id === id);
  }

  public getCentroids(): number[][] {
    return this.centroidsSubject.getValue();
  }

  public getClusterProfiles(): ClusterProfile[] {
    return this.clusterProfilesSubject.getValue();
  }

  public getSummary(): StatisticalSummary {
    const current = this.summarySubject.getValue();
    if (current) return current;
    return this.analyticsEngine.calculateStatisticalSummary(this.getApplications());
  }

  /**
   * Simula em tempo real uma modificação em uma aplicação sem persistir na lista principal
   */
  public simulateApplication(draftApp: ApplicationRisk): ApplicationRisk {
    const centroids = this.getCentroids();
    const evaluated = this.decisionSupport.evaluateApplication(draftApp, centroids);
    evaluated.isSimulated = true;
    return evaluated;
  }

  /**
   * Atualiza uma aplicação na carteira (cenário persistido pelo usuário)
   */
  public updateApplication(updatedApp: ApplicationRisk): void {
    const currentApps = this.getApplications().map(app => 
      app.id === updatedApp.id ? updatedApp : app
    );
    
    // Recalcula agrupamento e agregações
    const centroids = this.getCentroids();
    const evaluatedApps = currentApps.map(app => 
      this.decisionSupport.evaluateApplication(app, centroids)
    );
    evaluatedApps.sort((a, b) => b.rpiScore - a.rpiScore);

    this.applicationsSubject.next(evaluatedApps);
    this.updateAggregates(evaluatedApps, centroids);
  }

  /**
   * Restaura os dados padrão originais
   */
  public resetToDefaults(): void {
    this.initializePortfolio();
  }

  private updateAggregates(apps: ApplicationRisk[], centroids: number[][]): void {
    const summary = this.analyticsEngine.calculateStatisticalSummary(apps);
    this.summarySubject.next(summary);

    const profiles = this.analyticsEngine.getClusterProfiles(apps, centroids);
    this.clusterProfilesSubject.next(profiles);
  }
}
