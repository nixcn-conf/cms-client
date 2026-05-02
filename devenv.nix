{ pkgs, ... }:

{
  languages = {
    typescript = {
      enable = true;
      lsp.enable = true;
    };
    javascript = {
      enable = true;
      package = pkgs.nodejs_22;
      corepack.enable = true;
    };
  };
}
