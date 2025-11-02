/*
 * Copyright (c) 2020, salesforce.com, inc.
 * Todos os direitos reservados.
 * SPDX-License-Identifier: BSD-3-Clause
 *
 * Esse cabeçalho indica que o código segue a licença BSD-3,
 * usada pela Salesforce para componentes open-source.
 */

import { LightningElement, api, wire } from "lwc";
// Importa o módulo base do LWC e decoradores:
// - `api`: expõe propriedades públicas configuráveis no App Builder.
// - `wire`: faz ligação reativa com métodos Apex ou dados Salesforce.

import getAttachedDocuments from "@salesforce/apex/VideoViewerController.getAttachedDocuments";
// Método Apex responsável por buscar os arquivos (ContentDocuments) anexados ao registro.

import getBaseUrl from "@salesforce/apex/VideoViewerController.getBaseUrl";
// Método Apex que retorna a URL base da org (por exemplo: https://minhaorg.lightning.force.com).

import CONTENTDOCUMENT_OBJECT from "@salesforce/schema/ContentDocument";
// Importa o objeto padrão Salesforce para comparação de tipo de objeto.

import FORM_FACTOR from "@salesforce/client/formFactor";
// Retorna o tipo de dispositivo atual: "Large" (desktop), "Medium" (tablet), ou "Small" (mobile).

import { getBaseVideoUrl } from "./utils";
// Função auxiliar que converte lightning.force.com → file.force.com, 
// garantindo que os vídeos carreguem corretamente.


// ===========================================================================
// Componente principal: VideoViewer
// ===========================================================================
export default class VideoViewer extends LightningElement {
  // ==========================================================
  // PROPRIEDADES PÚBLICAS CONFIGURÁVEIS NO APP BUILDER
  // ==========================================================

  @api title;                     // Título exibido no topo do componente.
  @api muted;                     // Define se o vídeo inicia sem som.
  @api showVideoName;             // Controla se o nome do vídeo será mostrado.
  @api desktopWidth;              // Largura do vídeo em desktops.
  @api desktopHeight;             // Altura do vídeo em desktops.
  @api tabletWidth;               // Largura do vídeo em tablets.
  @api tabletHeight;              // Altura do vídeo em tablets.
  @api mobileWidth;               // Largura do vídeo em celulares.
  @api mobileHeight;              // Altura do vídeo em celulares.
  @api showVideoCountInTitle;     // Exibe o número total de vídeos no título.
  @api showVideoDescription;      // Exibe ou não a descrição do vídeo.
  @api noVideoMessage;            // Mensagem mostrada quando não há vídeos.
  @api errorMessage;              // Mensagem mostrada quando ocorre erro.
  @api recordId;                  // ID do registro Salesforce em exibição.
  @api objectApiName;             // Nome da API do objeto (ex: Account, ContentDocument, etc).

  // ==========================================================
  // VARIÁVEIS INTERNAS DE CONTROLE
  // ==========================================================

  videoMap = {};                  // Armazena metadados dos vídeos (título, descrição, ID, etc).
  _currentVideoCount = 0;         // Índice do vídeo atual na lista.
  currentVideoTitle;              // Nome do vídeo atual.
  currentVideoDescription;        // Descrição do vídeo atual.
  totalVideos = 0;                // Quantidade total de vídeos carregados.

  forwardButtonDisabled = false;  // Desabilita o botão "Próximo" quando no último vídeo.
  previousButtonDisabled = true;  // Desabilita o botão "Anterior" quando no primeiro vídeo.

  hasNoVideos = true;             // Controla se deve mostrar o estado "sem vídeos".
  showNavigation = true;          // Mostra ou esconde os botões de navegação.
  hasLoadingCompleted = false;    // Mostra o spinner até o carregamento terminar.
  currentVideoUrl = "";           // URL final do vídeo atual.
  hasError = false;               // Controla a exibição do painel de erro.

  // ==========================================================
  // COMPUTED PROPERTIES (GETTERS)
  // ==========================================================

  // Retorna a URL base de download dos vídeos, convertendo o domínio.
  get baseVideoUrl() {
    return getBaseVideoUrl(this.baseUrl.data);
    // Exemplo: https://minhaorg.file.force.com/sfc/servlet.shepherd/document/download/
  }

  // Define a largura do player com base no tipo de dispositivo.
  get width() {
    switch (FORM_FACTOR) {
      case "Large": return this.desktopWidth;
      case "Medium": return this.tabletWidth;
      case "Small": return this.mobileWidth;
      default: return this.desktopWidth;
    }
  }

  // Define a altura do player com base no tipo de dispositivo.
  get height() {
    switch (FORM_FACTOR) {
      case "Large": return this.desktopHeight;
      case "Medium": return this.tabletHeight;
      case "Small": return this.mobileHeight;
      default: return this.desktopHeight;
    }
  }

  // Computa o título: adiciona o número de vídeos se configurado.
  get computedTitle() {
    return this.showVideoCountInTitle
      ? `${this.title} (${this.totalVideos})`
      : this.title;
  }

  // Getter para saber qual vídeo está sendo exibido.
  get currentVideoCount() {
    return this._currentVideoCount;
  }

  // Setter que atualiza o vídeo atual ao mudar o índice.
  set currentVideoCount(count) {
    const currentVideo = this.videoMap[count]; // Pega o vídeo atual do mapa.
    const currentDocumentId = currentVideo.ContentDocument.Id; // ID do arquivo.

    // Atualiza as informações exibidas no componente.
    this.currentVideoTitle = currentVideo.ContentDocument.Title;
    this.currentVideoDescription = currentVideo.ContentDocument.Description;

    // Monta a URL completa para exibição.
    this.currentVideoUrl = this.baseVideoUrl + currentDocumentId;

    // Atualiza o índice interno.
    this._currentVideoCount = count;
  }

  // ==========================================================
  // EVENTOS DE NAVEGAÇÃO ENTRE VÍDEOS
  // ==========================================================

  // Clique no botão "Anterior".
  handlePreviousClick() {
    if (this.currentVideoCount > 0) {
      this.currentVideoCount -= 1;        // Volta um vídeo.
      this.forwardButtonDisabled = false; // Reativa o botão "Próximo".
    }
    if (this.currentVideoCount === 0) {
      this.previousButtonDisabled = true; // Desativa o "Anterior" no início.
    }
  }

  // Clique no botão "Próximo".
  handleNextClick() {
    if (this.currentVideoCount < this.totalVideos - 1) {
      this.currentVideoCount += 1;        // Avança para o próximo vídeo.
      this.previousButtonDisabled = false;
    }
    if (this.currentVideoCount === this.totalVideos - 1) {
      this.forwardButtonDisabled = true;  // Desativa "Próximo" no último vídeo.
    }
  }

  // ==========================================================
  // CICLO DE VIDA E TRATAMENTO DE ERROS
  // ==========================================================

  renderedCallback() {
    // Esse método é chamado toda vez que o componente termina de renderizar.
    const video = this.template.querySelector("video");
    if (video) {
      // Se o elemento <video> existir, adiciona um listener para capturar erros.
      video.addEventListener("error", () => {
        this.hasError = true; // Mostra o painel de erro no HTML.
      });
    }
  }

  // ==========================================================
  // CONEXÕES COM BACKEND (APEX)
  // ==========================================================

  // 1️⃣ Recupera a URL base da organização.
  @wire(getBaseUrl)
  baseUrl; // O valor é armazenado em `this.baseUrl.data`

  // 2️⃣ Busca os arquivos anexados ao registro atual.
  @wire(getAttachedDocuments, { recordId: "$recordId" })
  getDocuments({ error, data }) {
    // Assim que o resultado vem do Apex, desativa o spinner.
    this.hasLoadingCompleted = true;

    if (data) {
      // Se houver arquivos retornados
      if (data.length) {
        // Converte a lista retornada em um objeto map.
        this.videoMap = Object.assign({}, data);

        // Define o vídeo inicial.
        this.currentVideoCount = 0;

        // Conta total de vídeos.
        this.totalVideos = data.length;

        // Mostra navegação apenas se houver mais de um vídeo.
        this.showNavigation = !!(data.length - 1);

        // Marca que há vídeos disponíveis.
        this.hasNoVideos = false;
      } else {
        // Caso não tenha vídeos.
        this.showNavigation = false;

        // Se o objeto for um arquivo (ContentDocument), tenta exibir ele diretamente.
        if (this.objectApiName === CONTENTDOCUMENT_OBJECT.objectApiName) {
          this.hasNoVideos = false;
          this.currentVideoUrl = this.baseVideoUrl + this.recordId;
        }
      }
    }

    // Caso o Apex retorne erro.
    if (error) {
      this.hasError = true;
    }
  }
}
