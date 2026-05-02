{ pkgs, ... }:

{
  languages = {
    typescript = {
      enable = true;
      lsp.enable = true;
    };
    javascript = {
      enable = true;
      package = pkgs.nodejs_24;
      corepack.enable = true;
    };
  };
}
