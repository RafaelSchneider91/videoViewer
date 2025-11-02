/**
 * Util methods
 * Atualizado para o domínio moderno *.file.force.com
 */

const DOWNLOAD_PATH = "/sfc/servlet.shepherd/document/download/";

/**
 * Retorna a URL base correta para download de vídeos, 
 * compatível com produção e sandbox.
 */
export function getBaseVideoUrl(baseUrl) {
  if (!baseUrl) {
    return "";
  }

  // Exemplo: baseUrl = https://stara--revprogram.sandbox.lightning.force.com
  let domain = baseUrl;

  // Troca o domínio lightning.force.com por file.force.com
  if (domain.includes(".lightning.force.com")) {
    domain = domain.replace(".lightning.force.com", ".file.force.com");
  } else if (domain.includes(".visual.force.com")) {
    domain = domain.replace(".visual.force.com", ".file.force.com");
  }

  // Retorna a base final para uso no componente
  return `${domain}${DOWNLOAD_PATH}`;
}
